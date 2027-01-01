import type { TFunction } from 'i18next';

import type { Units } from '@/constants/settings';
import type { PersonalRecord } from '@/database/services/WorkoutAnalytics';
import type { ExerciseTrackingType } from '@/utils/exerciseTracking';
import { formatTrackingSetSummary } from '@/utils/trackingFormat';

const TYPE_ORDER: PersonalRecord['type'][] = [
  'weight',
  'least_help',
  'reps',
  'one_rep_max',
  'volume',
  'distance',
  'duration',
];

const RECORD_TYPE_KEYS = {
  weight: 'weeklyReview.prTypes.weight',
  reps: 'weeklyReview.prTypes.reps',
  volume: 'weeklyReview.prTypes.volume',
  one_rep_max: 'weeklyReview.prTypes.one_rep_max',
  duration: 'weeklyReview.prTypes.duration',
  distance: 'weeklyReview.prTypes.distance',
  least_help: 'weeklyReview.prTypes.least_help',
} as const;

export type WeeklyRecordRow = {
  exerciseId: string;
  exerciseName: string;
  types: PersonalRecord['type'][];
  best: PersonalRecord['newRecord'];
  trackingType?: ExerciseTrackingType | null;
};

export function joinRecordTypes(types: PersonalRecord['type'][], t: TFunction): string {
  return types
    .map((type) => t(RECORD_TYPE_KEYS[type]))
    .reduce((first, second) => (first ? t('common.joinDot', { first, second }) : second), '');
}

export function formatRecordSet(
  record: Pick<PersonalRecord, 'trackingType' | 'newRecord'>,
  options: { units: Units; locale: string; weightUnit: string; repsLabel: string }
): string {
  const { weight, reps, durationS, distanceM } = record.newRecord;

  return formatTrackingSetSummary(
    record.trackingType ?? null,
    { weight, reps, durationS, distanceM },
    options
  );
}

function isBetterRecord(candidate: PersonalRecord, best: PersonalRecord): boolean {
  if (candidate.type === 'least_help') {
    return candidate.newRecord.weight < best.newRecord.weight;
  }

  if (candidate.type === 'distance') {
    return (candidate.newRecord.distanceM ?? 0) > (best.newRecord.distanceM ?? 0);
  }

  if (candidate.type === 'duration') {
    return (candidate.newRecord.durationS ?? 0) > (best.newRecord.durationS ?? 0);
  }

  return (
    candidate.newRecord.weight > best.newRecord.weight ||
    (candidate.newRecord.weight === best.newRecord.weight &&
      candidate.newRecord.reps > best.newRecord.reps)
  );
}

export function summarizeWeeklyRecords(records: PersonalRecord[]): WeeklyRecordRow[] {
  const rows = new Map<
    string,
    {
      exerciseId: string;
      exerciseName: string;
      types: PersonalRecord['type'][];
      bestRecord: PersonalRecord;
    }
  >();
  for (const record of records) {
    const row = rows.get(record.exerciseId);
    if (!row) {
      rows.set(record.exerciseId, {
        exerciseId: record.exerciseId,
        exerciseName: record.exerciseName,
        types: [record.type],
        bestRecord: record,
      });
      continue;
    }

    if (!row.types.includes(record.type)) {
      row.types.push(record.type);
    }

    if (isBetterRecord(record, row.bestRecord)) {
      row.bestRecord = record;
    }
  }

  return [...rows.values()].map(({ bestRecord, ...row }) => ({
    exerciseId: row.exerciseId,
    exerciseName: row.exerciseName,
    types: TYPE_ORDER.filter((type) => row.types.includes(type)),
    best: bestRecord.newRecord,
    ...(bestRecord.trackingType != null ? { trackingType: bestRecord.trackingType } : {}),
  }));
}
