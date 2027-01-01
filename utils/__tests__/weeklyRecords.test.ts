import type { TFunction } from 'i18next';

import type { PersonalRecord } from '@/database/services/WorkoutAnalytics';
import { formatRecordSet, joinRecordTypes, summarizeWeeklyRecords } from '@/utils/weeklyRecords';

const t = ((key: string, options?: { first?: string; second?: string }) =>
  key === 'common.joinDot'
    ? `${options?.first} · ${options?.second}`
    : key) as unknown as TFunction;

const pr = (
  exerciseId: string,
  type: PersonalRecord['type'],
  weight: number,
  reps: number
): PersonalRecord => ({
  exerciseId,
  exerciseName: exerciseId,
  type,
  previousBest: { weight: 0, reps: 0, volume: 0, date: 0 },
  newRecord: { weight, reps, volume: weight * reps },
});

describe('summarizeWeeklyRecords', () => {
  it('collapses a weight and a volume record on the same set into one row', () => {
    expect(
      summarizeWeeklyRecords([pr('bench', 'volume', 80, 6), pr('bench', 'weight', 80, 6)])
    ).toEqual([
      {
        exerciseId: 'bench',
        exerciseName: 'bench',
        types: ['weight', 'volume'],
        best: { weight: 80, reps: 6, volume: 480 },
      },
    ]);
  });

  it('keeps the heaviest set when an exercise set records in two sessions', () => {
    const [row] = summarizeWeeklyRecords([
      pr('bench', 'volume', 75, 8),
      pr('bench', 'weight', 85, 5),
    ]);
    expect(row.best).toEqual({ weight: 85, reps: 5, volume: 425 });
  });

  it('breaks a weight tie on reps', () => {
    const [row] = summarizeWeeklyRecords([pr('row', 'reps', 60, 10), pr('row', 'reps', 60, 12)]);
    expect(row.best.reps).toBe(12);
    expect(row.types).toEqual(['reps']);
  });

  it('keeps exercises in the order they first appear', () => {
    const rows = summarizeWeeklyRecords([
      pr('squat', 'weight', 120, 5),
      pr('bench', 'weight', 80, 5),
      pr('squat', 'volume', 120, 5),
    ]);
    expect(rows.map((row) => row.exerciseId)).toEqual(['squat', 'bench']);
  });
});

describe('joinRecordTypes', () => {
  it('returns a single record type label unchanged', () => {
    expect(joinRecordTypes(['reps'], t)).toBe('weeklyReview.prTypes.reps');
  });

  it('joins two record types with the dot separator', () => {
    expect(joinRecordTypes(['weight', 'volume'], t)).toBe(
      'weeklyReview.prTypes.weight · weeklyReview.prTypes.volume'
    );
  });

  it('joins three record types in order', () => {
    expect(joinRecordTypes(['weight', 'reps', 'volume'], t)).toBe(
      'weeklyReview.prTypes.weight · weeklyReview.prTypes.reps · weeklyReview.prTypes.volume'
    );
  });

  it('returns an empty string for no types', () => {
    expect(joinRecordTypes([], t)).toBe('');
  });
});

describe('formatRecordSet', () => {
  const options = {
    units: 'metric' as const,
    locale: 'en-US',
    weightUnit: 'kg',
    repsLabel: 'reps',
  };

  it('shows the typed signed weight for weighted and assisted exercises', () => {
    expect(
      formatRecordSet(
        {
          trackingType: 'bodyweight_weighted',
          newRecord: { weight: 10, reps: 8, volume: 0 },
        },
        options
      )
    ).toBe('+10 kg × 8');
    expect(
      formatRecordSet(
        {
          trackingType: 'bodyweight_assisted',
          newRecord: { weight: 20, reps: 8, volume: 0 },
        },
        options
      )
    ).toBe('-20 kg × 8');
  });

  it('shows the typed value for time and distance records', () => {
    expect(
      formatRecordSet(
        {
          trackingType: 'duration',
          newRecord: { weight: 0, reps: 0, volume: 0, durationS: 65 },
        },
        options
      )
    ).toBe('1:05');
    expect(
      formatRecordSet(
        {
          trackingType: 'reps_only',
          newRecord: { weight: 0, reps: 15, volume: 0 },
        },
        options
      )
    ).toBe('15 reps');
  });
});
