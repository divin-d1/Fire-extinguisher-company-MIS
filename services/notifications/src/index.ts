import express from 'express';
import cors from 'cors';
import { NotificationType } from '@fire/shared';
import {
  requestLogger,
  errorHandler,
  asyncHandler,
  authenticate,
  AuthRequest,
  prisma,
  createLogger,
  AppError,
} from '@fire/shared';

const log = createLogger('notification-service');
const app = express();
app.use(cors());
app.use(express.json());
app.use(requestLogger('notification-service'));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'notifications' }));

app.post(
  '/api/notifications/internal',
  asyncHandler(async (req, res) => {
    const key = req.headers['x-internal-key'];
    if (key !== (process.env.INTERNAL_KEY ?? 'internal')) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }

    const { userId, type, title, message, metadata } = req.body;
    const notification = await prisma.notification.create({
      data: {
        userId: userId ?? null,
        type: (type as NotificationType) ?? NotificationType.SYSTEM,
        title,
        message,
        metadata: metadata ?? undefined,
      },
    });

    log.info('Notification created', { id: notification.id, type: notification.type });
    res.status(201).json({ success: true, data: notification });
  })
);

app.get(
  '/api/notifications',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [{ userId: req.user!.sub }, { userId: null }],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: notifications });
  })
);

app.patch(
  '/api/notifications/:id/read',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const notification = await prisma.notification.update({
      where: { id: String(req.params.id) },
      data: { read: true },
    });
    res.json({ success: true, data: notification });
  })
);

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 3006;
app.listen(PORT, () => console.log(`Notification service on ${PORT}`));
