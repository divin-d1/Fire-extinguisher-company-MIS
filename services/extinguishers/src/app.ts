import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import { UserRole } from '@fire/shared';
import {
  requestLogger,
  errorHandler,
  validateBody,
  asyncHandler,
  authenticate,
  authorize,
  AuthRequest,
  createExtinguisherSchema,
  updateExtinguisherSchema,
  deleteConfirmSchema,
  requireConfirmation,
  prisma,
  createLogger,
  writeAuditLog,
  getClientMeta,
  AppError,
} from '@fire/shared';
import { formatExtinguisher, parseDate, toDbSize, toDbStatus, toDbType } from './helpers';

const log = createLogger('extinguisher-service');

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger('extinguisher-service'));

  try {
    const doc = YAML.load(path.join(__dirname, '..', 'openapi.yaml'));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(doc));
  } catch {
    /* optional */
  }

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'extinguishers' }));

  app.post(
    '/api/extinguishers',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.INSPECTOR),
    validateBody(createExtinguisherSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const body = req.body;
      const existing = await prisma.fireExtinguisher.findUnique({
        where: { serialNumber: body.serialNumber },
      });
      if (existing) {
        throw new AppError(409, 'Serial number already exists', 'DUPLICATE_SERIAL');
      }

      const ext = await prisma.fireExtinguisher.create({
        data: {
          serialNumber: body.serialNumber,
          location: body.location,
          type: toDbType(body.type),
          size: toDbSize(body.size),
          installationDate: parseDate(body.installationDate),
          expiryDate: parseDate(body.expiryDate),
          status: toDbStatus(body.status ?? 'ACTIVE'),
        },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'EXTINGUISHER_CREATED',
        resource: 'fire_extinguisher',
        resourceId: ext.id,
        details: { serialNumber: ext.serialNumber },
        ...getClientMeta(req),
      });

      log.info('Extinguisher registered', { id: ext.id, serial: ext.serialNumber });
      res.status(201).json({ success: true, data: formatExtinguisher(ext) });
    })
  );

  app.get(
    '/api/extinguishers',
    authenticate,
    asyncHandler(async (_req, res) => {
      const list = await prisma.fireExtinguisher.findMany({ orderBy: { createdAt: 'desc' } });
      res.json({ success: true, data: list.map(formatExtinguisher), count: list.length });
    })
  );

  app.get(
    '/api/extinguishers/:id',
    authenticate,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      const ext = await prisma.fireExtinguisher.findUnique({ where: { id } });
      if (!ext) throw new AppError(404, 'Fire extinguisher not found', 'NOT_FOUND');
      res.json({ success: true, data: formatExtinguisher(ext) });
    })
  );

  app.get(
    '/api/extinguishers/:id/status',
    authenticate,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id);
      const ext = await prisma.fireExtinguisher.findUnique({
        where: { id },
        include: {
          inspections: { orderBy: { scheduledDate: 'desc' }, take: 5 },
          maintenanceLogs: { orderBy: { maintenanceDate: 'desc' }, take: 5 },
        },
      });
      if (!ext) throw new AppError(404, 'Fire extinguisher not found', 'NOT_FOUND');

      const now = new Date();
      const daysToExpiry = Math.ceil(
        (ext.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      res.json({
        success: true,
        data: {
          ...formatExtinguisher(ext),
          compliance: {
            isExpired: ext.expiryDate < now,
            daysToExpiry,
            upcomingExpiration: daysToExpiry <= 30 && daysToExpiry > 0,
          },
          recentInspections: ext.inspections,
          recentMaintenance: ext.maintenanceLogs,
        },
      });
    })
  );

  app.put(
    '/api/extinguishers/:id',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.INSPECTOR),
    validateBody(updateExtinguisherSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const id = String(req.params.id);
      const body = req.body;
      if (body.serialNumber) {
        const dup = await prisma.fireExtinguisher.findFirst({
          where: { serialNumber: body.serialNumber, NOT: { id } },
        });
        if (dup) throw new AppError(409, 'Serial number already exists', 'DUPLICATE_SERIAL');
      }

      const ext = await prisma.fireExtinguisher.update({
        where: { id },
        data: {
          ...(body.serialNumber && { serialNumber: body.serialNumber }),
          ...(body.location && { location: body.location }),
          ...(body.type && { type: toDbType(body.type) }),
          ...(body.size && { size: toDbSize(body.size) }),
          ...(body.installationDate && { installationDate: parseDate(body.installationDate) }),
          ...(body.expiryDate && { expiryDate: parseDate(body.expiryDate) }),
          ...(body.status && { status: toDbStatus(body.status) }),
        },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'EXTINGUISHER_UPDATED',
        resource: 'fire_extinguisher',
        resourceId: ext.id,
        ...getClientMeta(req),
      });

      res.json({ success: true, data: formatExtinguisher(ext) });
    })
  );

  app.delete(
    '/api/extinguishers/:id',
    authenticate,
    authorize(UserRole.ADMIN),
    requireConfirmation('permanently delete this fire extinguisher record'),
    validateBody(deleteConfirmSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const id = String(req.params.id);
      const ext = await prisma.fireExtinguisher.findUnique({ where: { id } });
      if (!ext) throw new AppError(404, 'Fire extinguisher not found', 'NOT_FOUND');

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'EXTINGUISHER_DELETE_REQUESTED',
        resource: 'fire_extinguisher',
        resourceId: ext.id,
        details: { serialNumber: ext.serialNumber, confirmed: true },
        ...getClientMeta(req),
      });

      await prisma.fireExtinguisher.delete({ where: { id } });

      log.warn('Extinguisher deleted', { id: ext.id, serial: ext.serialNumber, by: req.user!.sub });

      res.json({
        success: true,
        message: 'Fire extinguisher record deleted',
        alert: 'Deletion has been logged in the audit trail.',
      });
    })
  );

  app.use(errorHandler);
  return app;
}
