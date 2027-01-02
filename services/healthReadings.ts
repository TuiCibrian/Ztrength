import type { Permission } from 'react-native-health-connect';

import type { HealthReadingKind } from '@/database/v13Schema';
import { healthConnectService, HealthConnectStatus } from '@/services/healthConnect';
import {
  HEALTH_READING_PERMISSIONS,
  HEALTH_READING_RECORD_TYPES,
  type HealthReadingRecordType,
} from '@/services/healthReadingPermissions';
import { handleError } from '@/utils/handleError';
import {
  glucoseMomentFromRelation,
  type HealthReadingImport,
  roundGlucoseMgDl,
} from '@/utils/healthReadings';
import { healthRules } from '@/utils/rules/health';
import { getTimezoneAt, offsetMinutesToTimezone } from '@/utils/timezone';

type ZoneOffset = { totalSeconds?: number } | null | undefined;

type RecordMetadata = {
  id?: string;
  dataOrigin?: string;
};

type RawPressure = {
  inMillimetersOfMercury?: number;
  value?: number;
};

type RawBloodPressure = {
  time?: string;
  zoneOffset?: ZoneOffset;
  systolic?: RawPressure | null;
  diastolic?: RawPressure | null;
  metadata?: RecordMetadata;
};

type RawBloodGlucose = {
  time?: string;
  zoneOffset?: ZoneOffset;
  level?: {
    inMilligramsPerDeciliter?: number;
    inMillimolesPerLiter?: number;
  } | null;
  relationToMeal?: number;
  metadata?: RecordMetadata;
};

type RawRestingHeartRate = {
  time?: string;
  zoneOffset?: ZoneOffset;
  beatsPerMinute?: number;
  metadata?: RecordMetadata;
};

export type HealthReadingReadRange = {
  startTime: number;
  endTime: number;
};

const MAX_READ_PAGES = 100;

export function isHealthReadingSupported(): boolean {
  return true;
}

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

function parseTime(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function timezoneOf(offset: ZoneOffset, measuredAt: number): string {
  const totalSeconds = offset?.totalSeconds;
  if (typeof totalSeconds === 'number' && Number.isFinite(totalSeconds)) {
    return offsetMinutesToTimezone(Math.round(totalSeconds / 60));
  }

  return getTimezoneAt(measuredAt);
}

function positive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function pressureOf(value: RawPressure | null | undefined): number | null {
  if (!value) {
    return null;
  }

  return positive(value.inMillimetersOfMercury ?? value.value);
}

async function readAllRecords(
  recordType: HealthReadingRecordType,
  range: HealthReadingReadRange
): Promise<unknown[]> {
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: new Date(range.startTime).toISOString(),
    endTime: new Date(range.endTime).toISOString(),
  };
  const records: unknown[] = [];
  let pageToken: string | undefined;
  let pageCount = 0;
  let page = (await healthConnectService.readRecords(recordType, timeRangeFilter)) as unknown as {
    records?: unknown[];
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
    })) as unknown as { records?: unknown[]; pageToken?: string };
  }

  return records;
}

export async function requestHealthReadingPermission(kind: HealthReadingKind): Promise<boolean> {
  try {
    if (!(await ensureInitialized())) {
      return false;
    }

    const permissions = HEALTH_READING_PERMISSIONS[kind] as unknown as Permission[];
    const result = await healthConnectService.requestPermissions(permissions);
    return result.denied.length === 0;
  } catch (error) {
    handleError(error, 'healthReadings.requestPermission', { showSnackbar: false });
    return false;
  }
}

export async function readHealthReadings(
  kind: HealthReadingKind,
  range: HealthReadingReadRange
): Promise<HealthReadingImport[]> {
  if (!(await ensureInitialized())) {
    return [];
  }

  const recordType = HEALTH_READING_RECORD_TYPES[kind];
  if (!(await healthConnectService.hasPermissionForRecordType(recordType, 'read'))) {
    return [];
  }

  const rawRecords = await readAllRecords(recordType, range);
  const readings: HealthReadingImport[] = [];
  for (const entry of rawRecords) {
    const common = entry as {
      time?: string;
      zoneOffset?: ZoneOffset;
      metadata?: RecordMetadata;
    };
    const sourceRecordId = common.metadata?.id?.trim();
    const measuredAt = parseTime(common.time);
    if (!sourceRecordId || measuredAt === null) {
      continue;
    }

    const timezone = timezoneOf(common.zoneOffset, measuredAt);
    if (kind === 'blood_pressure') {
      const raw = entry as RawBloodPressure;
      const systolic = pressureOf(raw.systolic);
      const diastolic = pressureOf(raw.diastolic);
      if (systolic === null || diastolic === null) {
        continue;
      }

      readings.push({
        kind,
        sourceRecordId,
        measuredAt,
        timezone,
        systolic: Math.round(systolic * 10) / 10,
        diastolic: Math.round(diastolic * 10) / 10,
      });
      continue;
    }

    if (kind === 'glucose') {
      const raw = entry as RawBloodGlucose;
      const direct = positive(raw.level?.inMilligramsPerDeciliter);
      const mmol = positive(raw.level?.inMillimolesPerLiter);
      const mgdl = direct ?? (mmol !== null ? mmol * healthRules.glucoseMgdlPerMmol : null);
      if (mgdl === null) {
        continue;
      }

      readings.push({
        kind,
        sourceRecordId,
        measuredAt,
        timezone,
        value: roundGlucoseMgDl(mgdl),
        context: glucoseMomentFromRelation(raw.relationToMeal),
      });
      continue;
    }

    const raw = entry as RawRestingHeartRate;
    const beatsPerMinute = positive(raw.beatsPerMinute);
    if (beatsPerMinute === null) {
      continue;
    }

    readings.push({
      kind,
      sourceRecordId,
      measuredAt,
      timezone,
      value: Math.round(beatsPerMinute),
    });
  }

  return readings;
}
