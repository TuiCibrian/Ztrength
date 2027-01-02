import type { Permission } from 'react-native-health-connect';

import { healthConnectService, HealthConnectStatus } from '@/services/healthConnect';
import { HEALTH_ACTIVITY_READ_PERMISSIONS } from '@/services/healthPermissionsShared';
import { handleError } from '@/utils/handleError';
import {
  HEALTH_ACTIVITY_SELF_ORIGIN,
  type HealthActivityReadRange,
  type HealthActivityRecord,
  healthTypeForExerciseType,
  sportForHealthType,
} from '@/utils/healthActivities';
import { getTimezoneAt, offsetMinutesToTimezone } from '@/utils/timezone';

type ZoneOffset = { totalSeconds?: number } | null | undefined;

type RecordMetadata = {
  id?: string;
  dataOrigin?: string;
};

type RawExerciseSession = {
  startTime: string;
  endTime: string;
  exerciseType: number;
  title?: string | null;
  startZoneOffset?: ZoneOffset;
  metadata?: RecordMetadata;
};

type RawDistance = {
  startTime: string;
  endTime: string;
  distance?: { inMeters?: number } | null;
  metadata?: RecordMetadata;
};

type RawCalories = {
  startTime: string;
  endTime: string;
  energy?: { inKilocalories?: number } | null;
  metadata?: RecordMetadata;
};

type RecordType = 'ExerciseSession' | 'Distance' | 'TotalCaloriesBurned';

const MAX_READ_PAGES = 100;

async function ensureInitialized(): Promise<boolean> {
  if (healthConnectService.getStatus() === HealthConnectStatus.AVAILABLE) {
    return true;
  }

  try {
    await healthConnectService.initializeHealthConnect();
    return healthConnectService.getStatus() === HealthConnectStatus.AVAILABLE;
  } catch {
    return false;
  }
}

async function readAllRecords<T>(recordType: RecordType, range: HealthActivityReadRange) {
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: new Date(range.startTime).toISOString(),
    endTime: new Date(range.endTime).toISOString(),
  };
  const records: T[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;

  let page = (await healthConnectService.readRecords(recordType, timeRangeFilter)) as unknown as {
    records?: T[];
    pageToken?: string;
  };
  while (pageCount < MAX_READ_PAGES) {
    records.push(...(page.records ?? []));
    pageToken = page.pageToken;
    pageCount += 1;
    if (!pageToken || pageCount >= MAX_READ_PAGES) {
      break;
    }

    page = (await healthConnectService.readRecords(recordType, timeRangeFilter, {
      pageToken,
    })) as unknown as { records?: T[]; pageToken?: string };
  }

  return records;
}

function parseWindow(startTime: string, endTime: string): { start: number; end: number } | null {
  const start = Date.parse(startTime);
  const end = Date.parse(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return null;
  }

  return { start, end };
}

function originOf(metadata: RecordMetadata | undefined): string | undefined {
  return metadata?.dataOrigin;
}

function isSelfRecord(metadata: RecordMetadata | undefined): boolean {
  return originOf(metadata) === HEALTH_ACTIVITY_SELF_ORIGIN;
}

function originsMatch(first: string | undefined, second: string | undefined): boolean {
  return first === undefined || second === undefined || first === second;
}

function windowsOverlap(
  a: { start: number; end: number },
  b: { start: number; end: number }
): boolean {
  return Math.min(a.end, b.end) > Math.max(a.start, b.start);
}

function timezoneFromOffset(offset: ZoneOffset, startedAt: number): string {
  const totalSeconds = offset?.totalSeconds;
  if (typeof totalSeconds === 'number' && Number.isFinite(totalSeconds)) {
    return offsetMinutesToTimezone(Math.round(totalSeconds / 60));
  }

  return getTimezoneAt(startedAt);
}

export async function requestHealthActivityPermissions(): Promise<boolean> {
  try {
    if (!(await ensureInitialized())) {
      return false;
    }

    const permissions = HEALTH_ACTIVITY_READ_PERMISSIONS.map(({ accessType, recordType }) => ({
      accessType,
      recordType,
    })) as unknown as Permission[];
    const result = await healthConnectService.requestPermissions(permissions);
    return result.denied.length === 0;
  } catch (error) {
    handleError(error, 'healthActivities.requestPermissions', { showSnackbar: false });
    return false;
  }
}

export async function readHealthActivities(
  range: HealthActivityReadRange
): Promise<HealthActivityRecord[]> {
  if (!(await ensureInitialized())) {
    return [];
  }

  if (!(await healthConnectService.hasPermissionForRecordType('ExerciseSession', 'read'))) {
    return [];
  }

  const sessions = await readAllRecords<RawExerciseSession>('ExerciseSession', range);
  if (sessions.length === 0) {
    return [];
  }

  const [hasDistance, hasCalories] = await Promise.all([
    healthConnectService.hasPermissionForRecordType('Distance', 'read'),
    healthConnectService.hasPermissionForRecordType('TotalCaloriesBurned', 'read'),
  ]);
  const [distances, calories] = await Promise.all([
    hasDistance ? readAllRecords<RawDistance>('Distance', range) : Promise.resolve([]),
    hasCalories ? readAllRecords<RawCalories>('TotalCaloriesBurned', range) : Promise.resolve([]),
  ]);

  const validDistances = distances
    .filter((record) => !isSelfRecord(record.metadata))
    .flatMap((record) => {
      const window = parseWindow(record.startTime, record.endTime);
      const meters = record.distance?.inMeters;
      if (!window || typeof meters !== 'number' || !Number.isFinite(meters) || meters <= 0) {
        return [];
      }

      return [{ ...window, meters, origin: originOf(record.metadata) }];
    });
  const validCalories = calories
    .filter((record) => !isSelfRecord(record.metadata))
    .flatMap((record) => {
      const window = parseWindow(record.startTime, record.endTime);
      const kcal = record.energy?.inKilocalories;
      if (!window || typeof kcal !== 'number' || !Number.isFinite(kcal) || kcal <= 0) {
        return [];
      }

      return [{ ...window, kcal, origin: originOf(record.metadata) }];
    });

  const records: HealthActivityRecord[] = [];
  for (const session of sessions) {
    if (isSelfRecord(session.metadata)) {
      continue;
    }

    const sourceRecordId = session.metadata?.id?.trim();
    const window = parseWindow(session.startTime, session.endTime);
    if (!sourceRecordId || !window) {
      continue;
    }

    const healthType = healthTypeForExerciseType(session.exerciseType);
    const sport = healthType ? sportForHealthType(healthType) : null;
    if (!healthType || !sport) {
      continue;
    }

    const origin = originOf(session.metadata);
    const distanceM = validDistances
      .filter((record) => originsMatch(origin, record.origin) && windowsOverlap(window, record))
      .reduce((total, record) => total + record.meters, 0);
    const caloriesKcal = validCalories
      .filter((record) => originsMatch(origin, record.origin) && windowsOverlap(window, record))
      .reduce((total, record) => total + record.kcal, 0);

    records.push({
      sourceRecordId,
      healthType,
      sport,
      title: session.title?.trim() || null,
      startedAt: window.start,
      endedAt: window.end,
      timezone: timezoneFromOffset(session.startZoneOffset, window.start),
      distanceM: distanceM > 0 ? distanceM : null,
      caloriesKcal: caloriesKcal > 0 ? caloriesKcal : null,
    });
  }

  return records;
}
