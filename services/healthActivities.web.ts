import type { HealthActivityReadRange, HealthActivityRecord } from '@/utils/healthActivities';

export async function requestHealthActivityPermissions(): Promise<boolean> {
  return true;
}

export async function readHealthActivities(
  _range: HealthActivityReadRange
): Promise<HealthActivityRecord[]> {
  return [];
}
