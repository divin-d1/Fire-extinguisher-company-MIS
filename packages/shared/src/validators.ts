import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a special character');

export const registerSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const logoutSchema = z.object({
  confirm: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm logout with confirm: true' }),
  }),
  refreshToken: z.string().optional(),
});

export const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: passwordSchema,
});

export const deleteConfirmSchema = z.object({
  confirm: z.literal(true),
});

export const extinguisherTypeEnum = z.enum(['WATER', 'CO2', 'FOAM', 'DRY_CHEMICAL']);
export const extinguisherSizeEnum = z.enum(['1.5 lb', '5 lb', '9 lb', '12 lb']);
export const extinguisherStatusEnum = z.enum(['ACTIVE', 'EXPIRED', 'MAINTENANCE', 'DECOMMISSIONED']);

const sizeMap: Record<string, string> = {
  '1.5 lb': 'LB_1_5',
  '5 lb': 'LB_5',
  '9 lb': 'LB_9',
  '12 lb': 'LB_12',
};

export function mapSizeToDb(size: string): string {
  return sizeMap[size] ?? size;
}

export function mapSizeFromDb(size: string): string {
  const reverse: Record<string, string> = {
    LB_1_5: '1.5 lb',
    LB_5: '5 lb',
    LB_9: '9 lb',
    LB_12: '12 lb',
  };
  return reverse[size] ?? size;
}

export const createExtinguisherSchema = z.object({
  serialNumber: z.string().min(1).max(50),
  location: z.string().min(1).max(255),
  type: extinguisherTypeEnum,
  size: extinguisherSizeEnum,
  installationDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  expiryDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  status: extinguisherStatusEnum.optional().default('ACTIVE'),
});

export const updateExtinguisherSchema = createExtinguisherSchema.partial();

export const scheduleInspectionSchema = z.object({
  extinguisherId: z.string().uuid(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:mm format'),
  notifyPersonnel: z.boolean().optional().default(true),
});

export const completeInspectionSchema = z.object({
  resultNotes: z.string().min(1),
});

export const maintenanceLogSchema = z.object({
  extinguisherId: z.string().uuid(),
  actionTaken: z.string().min(1),
  maintenanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  issuesIdentified: z.string().optional(),
  notes: z.string().optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'INSPECTOR', 'USER']),
});
