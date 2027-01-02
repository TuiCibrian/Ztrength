import type { HealthReadingKind } from '@/database/v13Schema';
import type { HealthReadingImport } from '@/utils/healthReadings';

import type { HealthReadingReadRange } from './healthReadings';

export function isHealthReadingSupported(): boolean {
  return false;
}

export async function requestHealthReadingPermission(_kind: HealthReadingKind): Promise<boolean> {
  return false;
}

export async function readHealthReadings(
  _kind: HealthReadingKind,
  _range: HealthReadingReadRange
): Promise<HealthReadingImport[]> {
  return [];
}
