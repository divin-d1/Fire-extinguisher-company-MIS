import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { UserRole, InspectionStatus } from '@fire/shared';
import {
  requestLogger,
  errorHandler,
  validateBody,
  asyncHandler,
  authenticate,
  authorize,
  AuthRequest,
  scheduleInspectionSchema,
  completeInspectionSchema,
  maintenanceLogSchema,
  prisma,
  createLogger,
  writeAuditLog,
  getClientMeta,
  AppError,
} from '@fire/shared';
import { sendNotification } from './notify';

const log = createLogger('inspection-service');

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger('inspection-service'));

  try {
    const doc = YAML.load(path.join(__dirname, '..', 'openapi.yaml'));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(doc));
  } catch {
    /* optional */
  }

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'inspections' }));

  app.post(
    '/api/inspections/schedule',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.INSPECTOR, UserRole.USER),
    validateBody(scheduleInspectionSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const { extinguisherId, scheduledDate, scheduledTime, notifyPersonnel } = req.body;

      const ext = await prisma.fireExtinguisher.findUnique({ where: { id: extinguisherId } });
      if (!ext) throw new AppError(404, 'Fire extinguisher not found', 'NOT_FOUND');

      const inspection = await prisma.inspection.create({
        data: {
          extinguisherId,
          scheduledById: req.user!.sub,
          scheduledDate: parseDate(scheduledDate),
          scheduledTime,
          status: InspectionStatus.SCHEDULED,
        },
        include: {
          extinguisher: true,
          scheduledBy: { select: { email: true, firstName: true, lastName: true } },
        },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'INSPECTION_SCHEDULED',
        resource: 'inspection',
        resourceId: inspection.id,
        details: { extinguisherId, scheduledDate, scheduledTime },
        ...getClientMeta(req),
      });

      if (notifyPersonnel !== false) {
        const inspectors = await prisma.user.findMany({
          where: { role: { in: [UserRole.INSPECTOR, UserRole.ADMIN] }, isActive: true },
        });

        for (const inspector of inspectors) {
          await sendNotification({
            userId: inspector.id,
            type: 'INSPECTION_SCHEDULED',
            title: 'Inspection Scheduled',
            message: `Inspection for ${ext.serialNumber} at ${ext.location} on ${scheduledDate} at ${scheduledTime}`,
            metadata: { inspectionId: inspection.id, extinguisherId },
          });
        }
      }

      log.info('Inspection scheduled', { inspectionId: inspection.id });

      res.status(201).json({
        success: true,
        data: inspection,
        message: notifyPersonnel !== false ? 'Inspection scheduled and personnel notified' : 'Inspection scheduled',
      });
    })
  );

  app.get(
    '/api/inspections',
    authenticate,
    asyncHandler(async (req, res) => {
      const status = req.query.status as InspectionStatus | undefined;
      const inspections = await prisma.inspection.findMany({
        where: status ? { status } : undefined,
        include: {
          extinguisher: { select: { serialNumber: true, location: true } },
          scheduledBy: { select: { firstName: true, lastName: true, email: true } },
          conductedBy: { select: { firstName: true, lastName: true, email: true } },
        },
        orderBy: { scheduledDate: 'asc' },
      });
      res.json({ success: true, data: inspections });
    })
  );

  app.get(
    '/api/inspections/:id',
    authenticate,
    asyncHandler(async (req, res) => {
      const inspection = await prisma.inspection.findUnique({
        where: { id: String(req.params.id) },
        include: { extinguisher: true, scheduledBy: true, conductedBy: true },
      });
      if (!inspection) throw new AppError(404, 'Inspection not found', 'NOT_FOUND');
      res.json({ success: true, data: inspection });
    })
  );

  app.patch(
    '/api/inspections/:id/complete',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.INSPECTOR),
    validateBody(completeInspectionSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const inspection = await prisma.inspection.update({
        where: { id: String(req.params.id) },
        data: {
          status: InspectionStatus.COMPLETED,
          conductedById: req.user!.sub,
          resultNotes: req.body.resultNotes,
          completedAt: new Date(),
        },
        include: { extinguisher: true },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'INSPECTION_COMPLETED',
        resource: 'inspection',
        resourceId: inspection.id,
        ...getClientMeta(req),
      });

      res.json({ success: true, data: inspection });
    })
  );

  app.post(
    '/api/maintenance',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.INSPECTOR),
    validateBody(maintenanceLogSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const { extinguisherId, actionTaken, maintenanceDate, issuesIdentified, notes } = req.body;

      const ext = await prisma.fireExtinguisher.findUnique({ where: { id: extinguisherId } });
      if (!ext) throw new AppError(404, 'Fire extinguisher not found', 'NOT_FOUND');

      const logEntry = await prisma.maintenanceLog.create({
        data: {
          extinguisherId,
          inspectorId: req.user!.sub,
          actionTaken,
          maintenanceDate: parseDate(maintenanceDate),
          issuesIdentified,
          notes,
        },
        include: {
          extinguisher: { select: { serialNumber: true, location: true } },
          inspector: { select: { firstName: true, lastName: true } },
        },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'MAINTENANCE_LOGGED',
        resource: 'maintenance_log',
        resourceId: logEntry.id,
        details: { actionTaken, extinguisherId },
        ...getClientMeta(req),
      });

      await sendNotification({
        type: 'MAINTENANCE_LOGGED',
        title: 'Maintenance Recorded',
        message: `Maintenance on ${ext.serialNumber}: ${actionTaken}`,
        metadata: { maintenanceLogId: logEntry.id },
      });

      log.info('Maintenance logged', { id: logEntry.id });

      res.status(201).json({ success: true, data: logEntry });
    })
  );

  app.get(
    '/api/maintenance',
    authenticate,
    asyncHandler(async (req, res) => {
      const extinguisherId = req.query.extinguisherId as string | undefined;
      const logs = await prisma.maintenanceLog.findMany({
        where: extinguisherId ? { extinguisherId } : undefined,
        include: {
          extinguisher: { select: { serialNumber: true, location: true } },
          inspector: { select: { firstName: true, lastName: true } },
        },
        orderBy: { maintenanceDate: 'desc' },
      });
      res.json({ success: true, data: logs });
    })
  );

  app.use(errorHandler);
  return app;
}
