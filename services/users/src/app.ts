import express from 'express';
import cors from 'cors';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserRole } from '@fire/shared';
import {
  requestLogger,
  errorHandler,
  validateBody,
  asyncHandler,
  authenticate,
  authorize,
  AuthRequest,
  registerSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateUserRoleSchema,
  deleteConfirmSchema,
  requireConfirmation,
  prisma,
  createLogger,
  writeAuditLog,
  getClientMeta,
  AppError,
} from '@fire/shared';

const log = createLogger('user-service');

function sanitizeUser(user: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(requestLogger('user-service'));

  try {
    const doc = YAML.load(path.join(__dirname, '..', 'openapi.yaml'));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(doc));
  } catch {
    /* optional */
  }

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'users' }));

  app.post(
    '/api/users/register',
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const { firstName, lastName, email, password } = req.body;
      const normalizedEmail = email.toLowerCase();

      const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        throw new AppError(409, 'Email already registered', 'DUPLICATE_EMAIL');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await prisma.user.create({
        data: {
          firstName,
          lastName,
          email: normalizedEmail,
          passwordHash,
          role: UserRole.USER,
        },
      });

      await writeAuditLog({
        userId: user.id,
        action: 'USER_REGISTERED',
        resource: 'user',
        resourceId: user.id,
        ...getClientMeta(req),
      });

      log.info('User registered', { userId: user.id, email: user.email });

      res.status(201).json({
        success: true,
        data: sanitizeUser(user),
        message: 'Registration successful',
      });
    })
  );

  app.get(
    '/api/users/profile',
    authenticate,
    asyncHandler(async (req: AuthRequest, res) => {
      const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
      if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
      res.json({ success: true, data: sanitizeUser(user) });
    })
  );

  app.put(
    '/api/users/profile',
    authenticate,
    validateBody(updateProfileSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const { firstName, lastName, email } = req.body;
      if (email) {
        const dup = await prisma.user.findFirst({
          where: { email: email.toLowerCase(), NOT: { id: req.user!.sub } },
        });
        if (dup) throw new AppError(409, 'Email already in use', 'DUPLICATE_EMAIL');
      }

      const user = await prisma.user.update({
        where: { id: req.user!.sub },
        data: {
          ...(firstName && { firstName }),
          ...(lastName && { lastName }),
          ...(email && { email: email.toLowerCase() }),
        },
      });

      await writeAuditLog({
        userId: user.id,
        action: 'PROFILE_UPDATED',
        resource: 'user',
        resourceId: user.id,
        ...getClientMeta(req),
      });

      res.json({ success: true, data: sanitizeUser(user) });
    })
  );

  app.post(
    '/api/users/change-password',
    authenticate,
    validateBody(changePasswordSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const { currentPassword, newPassword } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.user!.sub } });
      if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) throw new AppError(401, 'Current password is incorrect', 'INVALID_PASSWORD');

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

      await writeAuditLog({
        userId: user.id,
        action: 'PASSWORD_CHANGED',
        resource: 'user',
        resourceId: user.id,
        ...getClientMeta(req),
      });

      res.json({ success: true, message: 'Password updated successfully' });
    })
  );

  app.post(
    '/api/users/forgot-password',
    validateBody(forgotPasswordSchema),
    asyncHandler(async (req, res) => {
      const { email } = req.body;
      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

      if (user) {
        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });

        await writeAuditLog({
          userId: user.id,
          action: 'PASSWORD_RESET_REQUESTED',
          resource: 'user',
          resourceId: user.id,
          details: { note: 'Token generated for password recovery' },
          ...getClientMeta(req),
        });

        log.info('Password reset token generated', { userId: user.id });

        if (process.env.NODE_ENV !== 'production') {
          return res.json({
            success: true,
            message: 'If the email exists, a reset link has been sent.',
            devToken: token,
          });
        }
      }

      res.json({
        success: true,
        message: 'If the email exists, a reset link has been sent.',
      });
    })
  );

  app.post(
    '/api/users/reset-password',
    validateBody(resetPasswordSchema),
    asyncHandler(async (req, res) => {
      const { token, newPassword } = req.body;
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const resetRecord = await prisma.passwordResetToken.findFirst({
        where: { tokenHash, used: false, expiresAt: { gt: new Date() } },
        include: { user: true },
      });

      if (!resetRecord) {
        throw new AppError(400, 'Invalid or expired reset token', 'INVALID_TOKEN');
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: resetRecord.userId },
          data: { passwordHash },
        }),
        prisma.passwordResetToken.update({
          where: { id: resetRecord.id },
          data: { used: true },
        }),
      ]);

      await writeAuditLog({
        userId: resetRecord.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        resource: 'user',
        resourceId: resetRecord.userId,
        ...getClientMeta(req),
      });

      res.json({ success: true, message: 'Password reset successful' });
    })
  );

  app.get(
    '/api/users',
    authenticate,
    authorize(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
      res.json({ success: true, data: users.map(sanitizeUser) });
    })
  );

  app.patch(
    '/api/users/:id/role',
    authenticate,
    authorize(UserRole.ADMIN),
    validateBody(updateUserRoleSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const user = await prisma.user.update({
        where: { id: String(req.params.id) },
        data: { role: req.body.role },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'USER_ROLE_UPDATED',
        resource: 'user',
        resourceId: user.id,
        details: { newRole: user.role },
        ...getClientMeta(req),
      });

      res.json({ success: true, data: sanitizeUser(user) });
    })
  );

  app.delete(
    '/api/users/:id',
    authenticate,
    authorize(UserRole.ADMIN),
    requireConfirmation('permanently deactivate this user account'),
    validateBody(deleteConfirmSchema),
    asyncHandler(async (req: AuthRequest, res) => {
      const user = await prisma.user.update({
        where: { id: String(req.params.id) },
        data: { isActive: false },
      });

      await writeAuditLog({
        userId: req.user!.sub,
        action: 'USER_DEACTIVATED',
        resource: 'user',
        resourceId: user.id,
        details: { confirmed: true },
        ...getClientMeta(req),
      });

      log.warn('User deactivated', { targetId: user.id, by: req.user!.sub });

      res.json({
        success: true,
        message: 'User account deactivated',
        alert: 'User can no longer log in. Action has been logged.',
      });
    })
  );

  app.get(
    '/api/users/audit-logs',
    authenticate,
    authorize(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const limit = Math.min(Number(req.query.limit) || 100, 500);
      const logs = await prisma.auditLog.findMany({
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true, firstName: true, lastName: true } } },
      });
      res.json({ success: true, data: logs });
    })
  );

  app.use(errorHandler);
  return app;
}
