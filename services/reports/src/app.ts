import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { UserRole } from '@fire/shared';
import {
  requestLogger,
  errorHandler,
  asyncHandler,
  authenticate,
  authorize,
  AuthRequest,
  createLogger,
  writeAuditLog,
  getClientMeta,
  AppError,
} from '@fire/shared';
import {
  getInventoryReport,
  getInspectionReport,
  getComplianceReport,
  getMaintenanceReport,
} from './reports';
import { toCsv, generatePdf, ensureExportDir } from './export';

const log = createLogger('report-service');

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger('report-service'));
  ensureExportDir();

  try {
    const doc = YAML.load(path.join(__dirname, '..', 'openapi.yaml'));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(doc));
  } catch {
    /* optional */
  }

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'reports' }));

  const reportAuth = [authenticate, authorize(UserRole.ADMIN, UserRole.INSPECTOR)] as const;

  app.get(
    '/api/reports/inventory',
    ...reportAuth,
    asyncHandler(async (_req, res) => {
      const data = await getInventoryReport();
      res.json({ success: true, data });
    })
  );

  app.get(
    '/api/reports/inspections',
    ...reportAuth,
    asyncHandler(async (_req, res) => {
      const data = await getInspectionReport();
      res.json({ success: true, data });
    })
  );

  app.get(
    '/api/reports/compliance',
    ...reportAuth,
    asyncHandler(async (_req, res) => {
      const data = await getComplianceReport();
      res.json({ success: true, data });
    })
  );

  app.get(
    '/api/reports/maintenance',
    ...reportAuth,
    asyncHandler(async (_req, res) => {
      const data = await getMaintenanceReport();
      res.json({ success: true, data });
    })
  );

  app.get(
    '/api/reports/dashboard',
    ...reportAuth,
    asyncHandler(async (_req, res) => {
      const [inventory, inspections, compliance, maintenance] = await Promise.all([
        getInventoryReport(),
        getInspectionReport(),
        getComplianceReport(),
        getMaintenanceReport(),
      ]);
      res.json({
        success: true,
        data: { inventory, inspections, compliance, maintenance },
      });
    })
  );

  app.get(
    '/api/reports/export/:type',
    ...reportAuth,
    asyncHandler(async (req: AuthRequest, res) => {
      const reportType = req.params.type as
        | 'inventory'
        | 'inspections'
        | 'compliance'
        | 'maintenance';
      const format = (req.query.format as string)?.toLowerCase() ?? 'json';

      const fetchers: Record<string, () => Promise<unknown>> = {
        inventory: getInventoryReport,
        inspections: getInspectionReport,
        compliance: getComplianceReport,
        maintenance: getMaintenanceReport,
      };

      if (!fetchers[reportType]) {
        throw new AppError(400, 'Invalid report type', 'VALIDATION_ERROR');
      }

      const data = await fetchers[reportType]();

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'REPORT_EXPORTED',
        resource: 'report',
        details: { reportType, format },
        ...getClientMeta(req),
      });

      if (format === 'csv') {
        const rows = flattenForCsv(data);
        const csv = toCsv(rows);
        const filename = `${reportType}_${Date.now()}.csv`;
        const filepath = path.join(ensureExportDir(), filename);
        fs.writeFileSync(filepath, csv);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csv);
        return;
      }

      if (format === 'pdf') {
        const sections = buildPdfSections(reportType, data);
        const filepath = await generatePdf(`${reportType} Report`, sections);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filepath)}"`);
        res.sendFile(filepath);
        return;
      }

      res.json({ success: true, data });
    })
  );

  app.use(errorHandler);
  return app;
}

function flattenForCsv(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data as Record<string, unknown>[];
  }
  if (typeof data === 'object' && data !== null) {
    const obj = data as Record<string, unknown>;
    for (const key of ['maintenanceHistory', 'recentActivities', 'expiredFireExtinguishers', 'upcomingExpirations', 'overdueDetails']) {
      if (Array.isArray(obj[key])) {
        return obj[key] as Record<string, unknown>[];
      }
    }
    return [obj];
  }
  return [{ value: data }];
}

function buildPdfSections(
  type: string,
  data: unknown
): { heading: string; lines: string[] }[] {
  const d = data as Record<string, unknown>;
  const sections: { heading: string; lines: string[] }[] = [];

  if (type === 'inventory') {
    sections.push({
      heading: 'Inventory Summary',
      lines: [
        `Total Extinguishers: ${d.totalNumber}`,
        `Daily Added: ${(d.dailySummary as { added: number })?.added}`,
        `Monthly Added: ${(d.monthlySummary as { added: number })?.added}`,
        `Yearly Added: ${(d.yearlySummary as { added: number })?.added}`,
      ],
    });
  } else if (type === 'inspections') {
    sections.push({
      heading: 'Inspection Summary',
      lines: [
        `Pending: ${d.pendingInspections}`,
        `Completed: ${d.completedInspections}`,
        `Overdue: ${d.overdueInspections}`,
      ],
    });
  } else if (type === 'compliance') {
    const status = d.complianceStatus as { complianceRate: number; total: number };
    sections.push({
      heading: 'Compliance Status',
      lines: [
        `Compliance Rate: ${status?.complianceRate}%`,
        `Total Units: ${status?.total}`,
        `Expired Count: ${(d.expiredFireExtinguishers as unknown[])?.length ?? 0}`,
        `Upcoming Expirations: ${(d.upcomingExpirations as unknown[])?.length ?? 0}`,
      ],
    });
  } else {
    sections.push({
      heading: 'Maintenance Summary',
      lines: [`Total Logs: ${d.totalLogs}`, `Recent Activities: ${(d.recentActivities as unknown[])?.length ?? 0}`],
    });
  }

  return sections;
}
