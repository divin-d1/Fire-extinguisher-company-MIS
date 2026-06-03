import { PrismaClient } from '@prisma/client';

/**
 * Global registry type definition to support PrismaClient singleton preservation
 * across hot-reloading events in non-production environments.
 */
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

/**
 * Singleton instance of the PrismaClient.
 * Avoids exhausting database connection pools by reusing the client instance
 * stored on the global object in development mode.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Only output warnings and errors in development to minimize I/O overhead.
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

// Bind client to global context in non-production environments to persist instance.
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

