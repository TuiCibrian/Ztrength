import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { CardioLogService } from '@/database/services/CardioLogService';
import { HealthActivityDecisionService } from '@/database/services/HealthActivityDecisionService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { readHealthActivities } from '@/services/healthActivities';
import { activityNameKey } from '@/utils/activityCatalogue';
import { handleError } from '@/utils/handleError';
import {
  buildHealthActivityOverview,
  EMPTY_HEALTH_ACTIVITY_OVERVIEW,
  type HealthActivityLogLike,
  healthActivityLookbackRange,
  type HealthActivityOverview,
  type HealthActivityRecord,
  selectAutoAddableRecords,
  sportForHealthType,
} from '@/utils/healthActivities';

let syncInFlight: Promise<HealthActivityOverview> | null = null;

export async function isHealthActivitiesEnabled(): Promise<boolean> {
  try {
    return await SettingsService.get(SETTINGS.readHealthActivities);
  } catch {
    return false;
  }
}

export async function isHealthActivitiesAskBeforeAddingEnabled(): Promise<boolean> {
  try {
    return await SettingsService.get(SETTINGS.healthActivitiesAskBeforeAdding);
  } catch {
    return true;
  }
}

async function loadMatchableLogs(rangeStartMs: number): Promise<HealthActivityLogLike[]> {
  const rows = await database
    .get<WorkoutLog>('workout_logs')
    .query(
      Q.where('type', 'cardio'),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('completed_at', Q.gte(rangeStartMs))
    )
    .fetch();

  return rows.map((log) => ({
    id: log.id,
    activity: log.activity ?? null,
    startedAt: log.startedAt,
    completedAt: log.completedAt ?? null,
    deletedAt: log.deletedAt ?? null,
  }));
}

function diaryLogFromWorkout(log: WorkoutLog): HealthActivityLogLike {
  return {
    id: log.id,
    activity: log.activity ?? null,
    startedAt: log.startedAt,
    completedAt: log.completedAt ?? null,
    deletedAt: log.deletedAt ?? null,
  };
}

export async function addHealthActivity(record: HealthActivityRecord): Promise<WorkoutLog> {
  const sport = record.sport ?? sportForHealthType(record.healthType);
  if (!sport) {
    throw new Error('Unsupported health activity');
  }

  const durationS = Math.max(1, Math.round((record.endedAt - record.startedAt) / 1000));
  const log = await CardioLogService.logCardioSession({
    activity: sport,
    workoutName: i18n.t(activityNameKey(sport)),
    durationS,
    startedAt: record.startedAt,
    endedAt: record.endedAt,
    distanceM: record.distanceM != null && record.distanceM > 0 ? record.distanceM : undefined,
    caloriesOverride:
      record.caloriesKcal != null && record.caloriesKcal > 0 ? record.caloriesKcal : undefined,
    effort: 'normal',
    timezone: record.timezone,
    exportToHealth: false,
  });

  await HealthActivityDecisionService.record({
    sourceRecordId: record.sourceRecordId,
    decision: 'added',
    workoutId: log.id,
  });

  return log;
}

export async function dismissHealthActivity(record: HealthActivityRecord): Promise<void> {
  await HealthActivityDecisionService.record({
    sourceRecordId: record.sourceRecordId,
    decision: 'dismissed',
  });
}

async function runHealthActivitiesSync(now: number): Promise<HealthActivityOverview> {
  if (!(await isHealthActivitiesEnabled())) {
    return EMPTY_HEALTH_ACTIVITY_OVERVIEW;
  }

  const range = healthActivityLookbackRange(now);
  const records = await readHealthActivities(range);
  const sourceIds = records.map((record) => record.sourceRecordId);
  const decisions = await HealthActivityDecisionService.findLiveBySourceIds(sourceIds);
  const logs = await loadMatchableLogs(range.startTime);
  const overview = buildHealthActivityOverview(records, logs, decisions);
  if (await isHealthActivitiesAskBeforeAddingEnabled()) {
    return overview;
  }

  const autoAddable = selectAutoAddableRecords(overview);
  if (autoAddable.length === 0) {
    return overview;
  }

  const updatedLogs = [...logs];
  let addedAny = false;
  for (const record of autoAddable) {
    try {
      const log = await addHealthActivity(record);
      updatedLogs.push(diaryLogFromWorkout(log));
      addedAny = true;
    } catch (error) {
      handleError(error, 'healthActivitiesSync.autoAdd', { showSnackbar: false });
    }
  }

  if (!addedAny) {
    return overview;
  }

  const updatedDecisions = await HealthActivityDecisionService.findLiveBySourceIds(sourceIds);
  return buildHealthActivityOverview(records, updatedLogs, updatedDecisions);
}

export function syncHealthActivities(
  options: { now?: number } = {}
): Promise<HealthActivityOverview> {
  if (syncInFlight) {
    return syncInFlight;
  }

  const request = runHealthActivitiesSync(options.now ?? Date.now());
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
