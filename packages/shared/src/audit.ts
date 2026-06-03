import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Represents the structure of an audit log entry.
 * Designed to capture security-relevant system operations and resource transitions.
 */
export interface AuditEntry {
  /** The unique identifier of the user who initiated the action. If null, the action was system-initiated. */
  userId?: string;
  /** Name of the action being performed (e.g., 'CREATE_EXTINGUISHER', 'AUTHENTICATE'). */
  action: string;
  /** Target entity or domain of the action. */
  resource: string;
  /** Primary identifier of the affected resource, if applicable. */
  resourceId?: string;
  /**
   * Additional context or state payload related to the action.
   * Typed as Prisma.JsonValue rather than InputJsonValue to ensure safe serialization
   * and broad compatibility across TS compilation environments.
   */
  details?: Prisma.JsonValue;
  /** Client's originating IP address. */
  ipAddress?: string;
  /** Client's user agent string. */
  userAgent?: string;
}

/**
 * Persists an audit log entry to the database.
 * Designed as a fire-and-forget log writer that gracefully catches errors to prevent
 * logging failures from blocking primary business operations.
 *
 * @param entry The audit log data payload to persist.
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        resource: entry.resource,
        resourceId: entry.resourceId,
        details: entry.details === null ? Prisma.JsonNull : (entry.details as any),
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
      },
    });
  } catch (err) {
    // Log failure locally to stderr; auditing is secondary to core transaction lifecycle.
    console.error('Failed to write audit log:', err);
  }
}

/**
 * Extracts client metadata from an incoming HTTP request.
 * Resolves real client IP behind load balancers/reverse proxies by parsing x-forwarded-for.
 *
 * @param req Simplified request object containing client IP and headers.
 */
export function getClientMeta(req: { ip?: string; headers: Record<string, unknown> }) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.ip ?? 'unknown';
  const userAgent = (req.headers['user-agent'] as string) ?? undefined;
  return { ipAddress: ip, userAgent };
}

