/**
 * Re-export Prisma enums and types so workspace services resolve them
 * via @fire/shared (avoids IDE issues when @prisma/client is hoisted at root).
 */
export {
  UserRole,
  InspectionStatus,
  ExtinguisherStatus,
  ExtinguisherType,
  ExtinguisherSize,
  NotificationType,
} from '@prisma/client';

export type {
  Prisma,
  User,
  FireExtinguisher,
  Inspection,
  MaintenanceLog,
  Notification,
  AuditLog,
} from '@prisma/client';
