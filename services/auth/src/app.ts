import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import {
  requestLogger,
  errorHandler,
  validateBody,
  requireConfirmation,
  asyncHandler,
  loginSchema,
  logoutSchema,
  prisma,
  createLogger,
  signAccessToken,
  verifyAccessToken,
  authenticate,
  AuthRequest,
  writeAuditLog,
  getClientMeta,
  AppError,
} from '@fire/shared';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const log = createLogger('auth-service');

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger('auth-service'));

  const openapiPath = path.join(__dirname, '..', 'openapi.yaml');
  try {
    const swaggerDoc = YAML.load(openapiPath);
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));
  } catch {
    log.warn('OpenAPI spec not found for auth service');
  }

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'auth' }));

  app.post(
    '/api/auth/login',
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const { email, password } = req.body;
      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

      if (!user || !user.isActive) {
        throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        await writeAuditLog({
          action: 'LOGIN_FAILED',
          resource: 'user',
          details: { email },
          ...getClientMeta(req),
        });
        throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
      }

      const accessToken = signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      const refreshToken = crypto.randomBytes(48).toString('hex');
      const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: refreshHash,
          expiresAt,
        },
      });

      await writeAuditLog({
        userId: user.id,
        action: 'LOGIN_SUCCESS',
        resource: 'user',
        resourceId: user.id,
        ...getClientMeta(req),
      });

      log.info('User logged in', { userId: user.id, email: user.email });

      res.json({
        success: true,
        data: {
          accessToken,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
          user: {
            id: user.id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
          },
        },
      });
    })
  );

  app.post(
    '/api/auth/logout',
    authenticate,
    requireConfirmation('logout and invalidate your session'),
    validateBody(logoutSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const userId = req.user!.sub;
      const { refreshToken } = req.body;

      if (refreshToken) {
        const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
        await prisma.refreshToken.updateMany({
          where: { userId, tokenHash: hash, revoked: false },
          data: { revoked: true },
        });
      } else {
        await prisma.refreshToken.updateMany({
          where: { userId, revoked: false },
          data: { revoked: true },
        });
      }

      await writeAuditLog({
        userId,
        action: 'LOGOUT',
        resource: 'session',
        resourceId: userId,
        details: { message: 'User confirmed logout' },
        ...getClientMeta(req),
      });

      log.info('User logged out', { userId });

      res.json({
        success: true,
        message: 'Logged out successfully. Session tokens have been revoked.',
      });
    })
  );

  app.post(
    '/api/auth/refresh',
    asyncHandler(async (req, res) => {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        throw new AppError(400, 'Refresh token required', 'VALIDATION_ERROR');
      }

      const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const stored = await prisma.refreshToken.findFirst({
        where: { tokenHash: hash, revoked: false, expiresAt: { gt: new Date() } },
        include: { user: true },
      });

      if (!stored || !stored.user.isActive) {
        throw new AppError(401, 'Invalid refresh token', 'INVALID_TOKEN');
      }

      const accessToken = signAccessToken({
        sub: stored.user.id,
        email: stored.user.email,
        role: stored.user.role,
      });

      res.json({ success: true, data: { accessToken } });
    })
  );

  app.get(
    '/api/auth/validate',
    asyncHandler(async (req, res) => {
      const header = req.headers.authorization;
      if (!header?.startsWith('Bearer ')) {
        throw new AppError(401, 'No token provided', 'UNAUTHORIZED');
      }
      const payload = verifyAccessToken(header.slice(7));
      res.json({ success: true, data: { valid: true, user: payload } });
    })
  );

  app.use(errorHandler);
  return app;
}
