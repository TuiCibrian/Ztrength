import { activityRules, areSportsCompatible, sportIdsForHealthType } from '@/utils/activityEnergy';
import { localDayClosedRangeForLastCalendarDays } from '@/utils/calendarDate';

export const HEALTH_ACTIVITY_SELF_ORIGIN = 'com.ztrength.app';

export type HealthActivityReadRange = {
  startTime: number;
  endTime: number;
};

export type HealthActivityRecord = {
  sourceRecordId: string;
  healthType: string;
  sport: string | null;
  title?: string | null;
  startedAt: number;
  endedAt: number;
  timezone: string;
  distanceM: number | null;
  caloriesKcal: number | null;
};

export type HealthActivityDecisionLike = {
  sourceRecordId: string;
  decision: 'added' | 'dismissed';
  workoutId?: string | null;
};

export type HealthActivityLogLike = {
  id: string;
  activity?: string | null;
  startedAt: number;
  completedAt?: number | null;
  deletedAt?: number | null;
};

export type HealthActivityOverviewItem = {
  record: HealthActivityRecord;
  sport: string;
  workoutId: string;
};

export type HealthActivityOverview = {
  pending: HealthActivityRecord[];
  logged: HealthActivityOverviewItem[];
};

export const EMPTY_HEALTH_ACTIVITY_OVERVIEW: HealthActivityOverview = {
  pending: [],
  logged: [],
};

const EXERCISE_TYPE_HEALTH_KEYS: Record<number, string> = {
  2: 'badminton',
  5: 'basketball',
  8: 'biking',
  9: 'biking_stationary',
  11: 'boxing',
  16: 'dancing',
  25: 'elliptical',
  32: 'golf',
  35: 'handball',
  37: 'hiking',
  39: 'ice_skating',
  44: 'martial_arts',
  48: 'pilates',
  50: 'racquetball',
  51: 'rock_climbing',
  53: 'rowing',
  54: 'rowing_machine',
  56: 'running',
  57: 'running_treadmill',
  60: 'skating',
  61: 'skiing',
  62: 'snowboarding',
  64: 'soccer',
  66: 'squash',
  73: 'swimming_open_water',
  74: 'swimming_pool',
  75: 'table_tennis',
  76: 'tennis',
  78: 'volleyball',
  79: 'walking',
  83: 'yoga',
};

export function healthTypeForExerciseType(exerciseType: number): string | null {
  return EXERCISE_TYPE_HEALTH_KEYS[exerciseType] ?? null;
}

export function sportForHealthType(healthType: string): string | null {
  return sportIdsForHealthType(healthType)[0] ?? null;
}

export function healthActivityLookbackRange(
  now: Date | number = Date.now()
): HealthActivityReadRange {
  const { startDate, endDate } = localDayClosedRangeForLastCalendarDays(
    typeof now === 'number' ? new Date(now) : now,
    activityRules.health.lookbackDays
  );

  return { startTime: startDate, endTime: endDate };
}

export function timesOverlapEnough(
  firstStart: number,
  firstEnd: number,
  secondStart: number,
  secondEnd: number,
  share: number = activityRules.health.overlapShare
): boolean {
  const firstDuration = firstEnd - firstStart;
  const secondDuration = secondEnd - secondStart;
  if (
    !Number.isFinite(firstDuration) ||
    !Number.isFinite(secondDuration) ||
    firstDuration <= 0 ||
    secondDuration <= 0
  ) {
    return false;
  }

  const overlap = Math.max(0, Math.min(firstEnd, secondEnd) - Math.max(firstStart, secondStart));
  return overlap > share * Math.min(firstDuration, secondDuration);
}

export function recordsAreSameActivity(
  first: HealthActivityRecord,
  second: HealthActivityRecord,
  share: number = activityRules.health.overlapShare
): boolean {
  if (!first.sport || !second.sport || !areSportsCompatible(first.sport, second.sport)) {
    return false;
  }

  return timesOverlapEnough(
    first.startedAt,
    first.endedAt,
    second.startedAt,
    second.endedAt,
    share
  );
}

export function logIsSameActivity(
  record: HealthActivityRecord,
  log: HealthActivityLogLike,
  share: number = activityRules.health.overlapShare
): boolean {
  if (!record.sport || !log.activity || !areSportsCompatible(record.sport, log.activity)) {
    return false;
  }

  return timesOverlapEnough(
    record.startedAt,
    record.endedAt,
    log.startedAt,
    log.completedAt ?? log.startedAt,
    share
  );
}

function isLiveLog(log: HealthActivityLogLike): boolean {
  return !log.deletedAt && log.completedAt != null && log.completedAt > log.startedAt;
}

function byNewest<T extends { record: HealthActivityRecord }>(items: readonly T[]): T[] {
  return [...items].sort(
    (a, b) =>
      b.record.startedAt - a.record.startedAt ||
      a.record.sourceRecordId.localeCompare(b.record.sourceRecordId)
  );
}

export function buildHealthActivityOverview(
  records: readonly HealthActivityRecord[],
  logs: readonly HealthActivityLogLike[],
  decisions: readonly HealthActivityDecisionLike[],
  share: number = activityRules.health.overlapShare
): HealthActivityOverview {
  const liveLogs = logs.filter(isLiveLog);
  const logById = new Map(liveLogs.map((log) => [log.id, log]));
  const decisionBySource = new Map(
    decisions.map((decision) => [decision.sourceRecordId, decision])
  );
  const seenSources = new Set<string>();
  const pending: HealthActivityRecord[] = [];
  const logged: HealthActivityOverviewItem[] = [];

  for (const record of records) {
    if (
      !record.sport ||
      record.endedAt <= record.startedAt ||
      !Number.isFinite(record.startedAt) ||
      seenSources.has(record.sourceRecordId)
    ) {
      continue;
    }

    seenSources.add(record.sourceRecordId);
    const decision = decisionBySource.get(record.sourceRecordId);
    if (decision?.decision === 'dismissed') {
      continue;
    }

    if (decision?.decision === 'added') {
      const linked = decision.workoutId ? logById.get(decision.workoutId) : undefined;
      const matched = linked ?? liveLogs.find((log) => logIsSameActivity(record, log, share));
      if (matched) {
        logged.push({ record, sport: record.sport, workoutId: matched.id });
      }

      continue;
    }

    const matched = liveLogs.find((log) => logIsSameActivity(record, log, share));
    if (matched) {
      logged.push({ record, sport: record.sport, workoutId: matched.id });
    } else {
      pending.push(record);
    }
  }

  return {
    pending: byNewest(pending.map((record) => ({ record }))).map(({ record }) => record),
    logged: byNewest(logged),
  };
}

export function selectAutoAddableRecords(
  overview: HealthActivityOverview,
  share: number = activityRules.health.overlapShare
): HealthActivityRecord[] {
  const visibleRecords = [...overview.pending, ...overview.logged.map((item) => item.record)];

  return overview.pending.filter(
    (record) =>
      !visibleRecords.some(
        (other) =>
          other.sourceRecordId !== record.sourceRecordId &&
          recordsAreSameActivity(record, other, share)
      )
  );
}
