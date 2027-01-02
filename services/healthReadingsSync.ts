import { HEALTH_READING_READ_SETTINGS } from '@/constants/settingDefinitions';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import { SettingsService } from '@/database/services/SettingsService';
import type { HealthReadingKind } from '@/database/v13Schema';
import { readHealthReadings } from '@/services/healthReadings';
import { handleError } from '@/utils/handleError';
import { HEALTH_READING_KIND_ORDER, healthConnectReadRange } from '@/utils/healthReadings';

export type SyncHealthReadingsResult = {
  imported: number;
};

let syncInFlight: Promise<SyncHealthReadingsResult> | null = null;

export async function isHealthReadingKindEnabled(kind: HealthReadingKind): Promise<boolean> {
  try {
    return await SettingsService.get(HEALTH_READING_READ_SETTINGS[kind]);
  } catch {
    return false;
  }
}

async function runSync(now: number): Promise<SyncHealthReadingsResult> {
  const range = healthConnectReadRange(now);
  let imported = 0;
  for (const kind of HEALTH_READING_KIND_ORDER) {
    if (!(await isHealthReadingKindEnabled(kind))) {
      continue;
    }

    try {
      const records = await readHealthReadings(kind, range);
      if (records.length === 0) {
        continue;
      }

      const existing = await HealthReadingService.findExistingSourceRecordIds(
        records.map((record) => record.sourceRecordId)
      );
      for (const record of records) {
        if (existing.has(record.sourceRecordId)) {
          continue;
        }

        await HealthReadingService.save({
          kind: record.kind,
          measuredAt: record.measuredAt,
          timezone: record.timezone,
          source: 'health',
          sourceRecordId: record.sourceRecordId,
          systolic: record.systolic,
          diastolic: record.diastolic,
          value: record.value,
          context: record.context,
        });
        existing.add(record.sourceRecordId);
        imported += 1;
      }
    } catch (error) {
      handleError(error, `healthReadingsSync.${kind}`, { showSnackbar: false });
    }
  }

  return { imported };
}

export function syncHealthReadings(
  options: { now?: number } = {}
): Promise<SyncHealthReadingsResult> {
  if (syncInFlight) {
    return syncInFlight;
  }

  const request = runSync(options.now ?? Date.now());
  syncInFlight = request;
  request.then(
    () => {
      if (syncInFlight === request) {
        syncInFlight = null;
      }
    },
    () => {
      if (syncInFlight === request) {
        syncInFlight = null;
      }
    }
  );

  return request;
}
