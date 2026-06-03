import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { requestLogger, createLogger } from '@fire/shared';

const log = createLogger('api-gateway');
const PORT = Number(process.env.GATEWAY_PORT) || 3000;

const services = {
  auth: process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001',
  users: process.env.USER_SERVICE_URL ?? 'http://localhost:3002',
  extinguishers: process.env.EXTINGUISHER_SERVICE_URL ?? 'http://localhost:3003',
  inspections: process.env.INSPECTION_SERVICE_URL ?? 'http://localhost:3004',
  reports: process.env.REPORT_SERVICE_URL ?? 'http://localhost:3005',
  notifications: process.env.NOTIFICATION_SERVICE_URL ?? 'http://localhost:3006',
};

const app = express();
app.use(cors());
app.use(express.json());
app.use(requestLogger('api-gateway'));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'api-gateway',
    services: Object.keys(services),
  });
});

try {
  const doc = YAML.load(path.join(__dirname, '..', 'openapi.yaml'));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(doc));
} catch {
  log.warn('Gateway OpenAPI not loaded');
}

function proxy(target: string, pathRewrite?: Record<string, string>) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite,
    on: {
      error: (err, _req, res) => {
        log.error('Proxy error', { error: String(err) });
        if (res && 'writeHead' in res) {
          (res as express.Response).status(502).json({
            success: false,
            error: { message: 'Upstream service unavailable' },
          });
        }
      },
    },
  });
}

app.use('/api/auth', proxy(services.auth));
app.use('/api/users', proxy(services.users));
app.use('/api/extinguishers', proxy(services.extinguishers));
app.use('/api/inspections', proxy(services.inspections));
app.use('/api/maintenance', proxy(services.inspections));
app.use('/api/reports', proxy(services.reports));
app.use('/api/notifications', proxy(services.notifications));

app.listen(PORT, () => {
  log.info(`API Gateway listening on port ${PORT}`);
  console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
});
