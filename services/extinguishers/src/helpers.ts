import {
  ExtinguisherType,
  ExtinguisherSize,
  ExtinguisherStatus,
  FireExtinguisher,
} from '@fire/shared';
import { mapSizeFromDb, mapSizeToDb } from '@fire/shared';

const typeLabels: Record<ExtinguisherType, string> = {
  WATER: 'Water',
  CO2: 'CO₂',
  FOAM: 'Foam',
  DRY_CHEMICAL: 'Dry Chemical',
};

export function parseDate(value: string): Date {
  return value.includes('T') ? new Date(value) : new Date(`${value}T00:00:00.000Z`);
}

export function toDbType(type: string): ExtinguisherType {
  const map: Record<string, ExtinguisherType> = {
    WATER: ExtinguisherType.WATER,
    CO2: ExtinguisherType.CO2,
    FOAM: ExtinguisherType.FOAM,
    DRY_CHEMICAL: ExtinguisherType.DRY_CHEMICAL,
  };
  return map[type] ?? (type as ExtinguisherType);
}

export function toDbSize(size: string): ExtinguisherSize {
  const mapped = mapSizeToDb(size);
  return mapped as ExtinguisherSize;
}

export function formatExtinguisher(ext: FireExtinguisher) {
  return {
    id: ext.id,
    serialNumber: ext.serialNumber,
    location: ext.location,
    type: ext.type,
    typeLabel: typeLabels[ext.type],
    size: mapSizeFromDb(ext.size),
    installationDate: ext.installationDate.toISOString().split('T')[0],
    expiryDate: ext.expiryDate.toISOString().split('T')[0],
    status: ext.status,
    createdAt: ext.createdAt,
    updatedAt: ext.updatedAt,
  };
}

export function toDbStatus(status: string): ExtinguisherStatus {
  return status as ExtinguisherStatus;
}
