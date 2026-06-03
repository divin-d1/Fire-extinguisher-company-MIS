import { InspectionStatus, ExtinguisherStatus } from '@fire/shared';
import { prisma } from '@fire/shared';

type StatusCountRow = {
  status: ExtinguisherStatus;
  _count: number;
};

export async function getInventoryReport() {
  const total = await prisma.fireExtinguisher.count();
  const byStatus = await prisma.fireExtinguisher.groupBy({
    by: ['status'],
    _count: true,
  });

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  const [dailyAdded, monthlyAdded, yearlyAdded] = await Promise.all([
    prisma.fireExtinguisher.count({ where: { createdAt: { gte: startOfDay } } }),
    prisma.fireExtinguisher.count({ where: { createdAt: { gte: startOfMonth } } }),
    prisma.fireExtinguisher.count({ where: { createdAt: { gte: startOfYear } } }),
  ]);

  return {
    totalNumber: total,
    byStatus: (byStatus as StatusCountRow[]).map((s) => ({ status: s.status, count: s._count })),
    dailySummary: { added: dailyAdded, asOf: now.toISOString() },
    monthlySummary: { added: monthlyAdded, month: now.getMonth() + 1, year: now.getFullYear() },
    yearlySummary: { added: yearlyAdded, year: now.getFullYear() },
    generatedAt: now.toISOString(),
  };
}

export async function getInspectionReport() {
  const now = new Date();

  const [pending, completed, overdueList] = await Promise.all([
    prisma.inspection.count({ where: { status: InspectionStatus.SCHEDULED } }),
    prisma.inspection.count({ where: { status: InspectionStatus.COMPLETED } }),
    prisma.inspection.findMany({
      where: {
        status: InspectionStatus.SCHEDULED,
        scheduledDate: { lt: now },
      },
      include: { extinguisher: { select: { serialNumber: true, location: true } } },
    }),
  ]);

  await prisma.inspection.updateMany({
    where: {
      status: InspectionStatus.SCHEDULED,
      scheduledDate: { lt: now },
    },
    data: { status: InspectionStatus.OVERDUE },
  });

  const overdue = overdueList.length;

  return {
    pendingInspections: pending,
    completedInspections: completed,
    overdueInspections: overdue,
    overdueDetails: overdueList,
    generatedAt: now.toISOString(),
  };
}

export async function getComplianceReport() {
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [expired, upcoming, all] = await Promise.all([
    prisma.fireExtinguisher.findMany({
      where: { OR: [{ expiryDate: { lt: now } }, { status: ExtinguisherStatus.EXPIRED }] },
    }),
    prisma.fireExtinguisher.findMany({
      where: { expiryDate: { gte: now, lte: thirtyDays }, status: ExtinguisherStatus.ACTIVE },
    }),
    prisma.fireExtinguisher.groupBy({ by: ['status'], _count: true }),
  ]);

  const statusCounts = all as StatusCountRow[];
  const total = statusCounts.reduce((sum: number, s: StatusCountRow) => sum + s._count, 0);
  const compliant = statusCounts.find((s: StatusCountRow) => s.status === ExtinguisherStatus.ACTIVE)?._count ?? 0;

  return {
    expiredFireExtinguishers: expired,
    upcomingExpirations: upcoming,
    complianceStatus: {
      total,
      compliantCount: compliant,
      complianceRate: total > 0 ? Math.round((compliant / total) * 100) : 100,
    },
    generatedAt: now.toISOString(),
  };
}

export async function getMaintenanceReport() {
  const logs = await prisma.maintenanceLog.findMany({
    include: {
      extinguisher: { select: { serialNumber: true } },
      inspector: { select: { firstName: true, lastName: true } },
    },
    orderBy: { maintenanceDate: 'desc' },
  });

  const frequency: Record<string, number> = {};
  for (const log of logs) {
    frequency[log.extinguisherId] = (frequency[log.extinguisherId] ?? 0) + 1;
  }

  return {
    maintenanceHistory: logs,
    maintenanceFrequency: Object.entries(frequency).map(([extinguisherId, count]) => ({
      extinguisherId,
      count,
    })),
    recentActivities: logs.slice(0, 20),
    totalLogs: logs.length,
    generatedAt: new Date().toISOString(),
  };
}
