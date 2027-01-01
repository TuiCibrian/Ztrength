import { enUS } from 'date-fns/locale';

import {
  formatMonthRecord,
  monthFromParam,
  monthKeyOf,
  monthName,
  monthTitle,
  shortMonthTitle,
} from '@/components/stats/monthReportDisplay';
import type { ExerciseRecord } from '@/utils/trainingStats/records';

const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).getTime();

function record(overrides: Partial<ExerciseRecord> & Pick<ExerciseRecord, 'type'>): ExerciseRecord {
  return {
    exerciseId: 'bench',
    exerciseName: 'Bench press',
    trackingType: 'weight_reps',
    previousBest: { weight: 80, reps: 8, volume: 640, date: 1 },
    newRecord: { weight: 90, reps: 8, volume: 720 },
    workoutId: 'w1',
    date: 100,
    day: 0,
    kinds: [overrides.type],
    newSet: {},
    previousSet: {},
    ...overrides,
  };
}

const metric = {
  exerciseUnits: 'metric' as const,
  accountUnits: 'metric' as const,
  locale: 'en-US',
  exerciseWeightUnit: 'kg',
  accountWeightUnit: 'kg',
  repsLabel: 'reps',
};

describe('month report display helpers', () => {
  it('reads a month key and falls back to the current month', () => {
    expect(monthFromParam('2026-12', at(2027, 1, 5))).toBe(at(2026, 12, 1, 0));
    expect(monthFromParam(['2026-02'], at(2027, 1, 5))).toBe(at(2026, 2, 1, 0));
    expect(monthFromParam('2026-13', at(2027, 1, 5))).toBe(at(2027, 1, 1, 0));
    expect(monthFromParam('not-a-month', at(2027, 1, 5))).toBe(at(2027, 1, 1, 0));
    expect(monthFromParam(undefined, at(2027, 1, 5))).toBe(at(2027, 1, 1, 0));
  });

  it('formats the month key and localized labels', () => {
    const december = at(2026, 12, 15);
    expect(monthKeyOf(december)).toBe('2026-12');
    expect(monthTitle(december, enUS)).toBe('December 2026');
    expect(shortMonthTitle(december, enUS)).toBe('Dec 2026');
    expect(monthName(december, enUS)).toBe('December');
  });

  it('groups thousands in volume records in Spanish', () => {
    expect(
      formatMonthRecord(
        record({
          type: 'volume',
          newRecord: { weight: 0, reps: 0, volume: 2160 },
          previousBest: { weight: 0, reps: 0, volume: 1540, date: 1 },
        }),
        {
          ...metric,
          locale: 'es-ES',
          exerciseWeightUnit: 'kg',
          accountWeightUnit: 'kg',
        }
      )
    ).toEqual({ newValue: '2.160 kg', previousValue: '1.540 kg' });
  });

  it('formats a weight record with the typed unit', () => {
    expect(formatMonthRecord(record({ type: 'weight' }), metric)).toEqual({
      newValue: '90 kg',
      previousValue: '80 kg',
    });
    expect(
      formatMonthRecord(record({ type: 'weight' }), {
        ...metric,
        exerciseUnits: 'imperial',
        exerciseWeightUnit: 'lb',
      })
    ).toEqual({ newValue: '198.4 lb', previousValue: '176.4 lb' });
  });

  it('keeps the added and assisted signs on bodyweight records', () => {
    const added = record({
      type: 'weight',
      trackingType: 'bodyweight_weighted',
      newRecord: { weight: 10, reps: 8, volume: 0 },
      previousBest: { weight: 7.5, reps: 8, volume: 0, date: 1 },
    });
    expect(formatMonthRecord(added, metric)).toEqual({
      newValue: '+10 kg',
      previousValue: '+7.5 kg',
    });

    const assisted = record({
      type: 'least_help',
      trackingType: 'bodyweight_assisted',
      newRecord: { weight: 10, reps: 8, volume: 0 },
      previousBest: { weight: 20, reps: 8, volume: 0, date: 1 },
    });
    expect(formatMonthRecord(assisted, metric)).toEqual({
      newValue: '-10 kg',
      previousValue: '-20 kg',
    });

    const imperialExercise = {
      ...metric,
      exerciseUnits: 'imperial' as const,
      exerciseWeightUnit: 'lb',
    };
    expect(formatMonthRecord(added, imperialExercise)).toEqual({
      newValue: '+22 lb',
      previousValue: '+16.5 lb',
    });
    expect(formatMonthRecord(assisted, imperialExercise)).toEqual({
      newValue: '-22 lb',
      previousValue: '-44.1 lb',
    });
  });

  it('formats reps, duration, distance, volume and estimated 1RM records', () => {
    expect(
      formatMonthRecord(
        record({
          type: 'reps',
          newRecord: { weight: 80, reps: 12, volume: 960 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        metric
      )
    ).toEqual({ newValue: '12 reps', previousValue: '10 reps' });

    expect(
      formatMonthRecord(
        record({
          type: 'duration',
          trackingType: 'duration',
          newRecord: { weight: 0, reps: 0, volume: 0, durationS: 90 },
          previousBest: { weight: 0, reps: 0, volume: 0, date: 1, durationS: 75 },
        }),
        metric
      )
    ).toEqual({ newValue: '1:30', previousValue: '1:15' });

    expect(
      formatMonthRecord(
        record({
          type: 'distance',
          trackingType: 'distance_duration',
          newRecord: { weight: 0, reps: 0, volume: 0, distanceM: 5000, durationS: 1800 },
          previousBest: {
            weight: 0,
            reps: 0,
            volume: 0,
            date: 1,
            distanceM: 3000,
            durationS: 1200,
          },
        }),
        metric
      )
    ).toEqual({ newValue: '5 km', previousValue: '3 km' });

    expect(
      formatMonthRecord(
        record({
          type: 'volume',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        metric
      )
    ).toEqual({ newValue: '900 kg', previousValue: '800 kg' });

    expect(
      formatMonthRecord(
        record({
          type: 'one_rep_max',
          newRecord: { weight: 90, reps: 5, volume: 450 },
          previousBest: { weight: 85, reps: 5, volume: 425, date: 1 },
        }),
        metric
      )
    ).toEqual({ newValue: '90 kg × 5', previousValue: '85 kg × 5' });
  });

  it('uses account units for volume and distance with an imperial exercise override', () => {
    const imperialExercise = {
      ...metric,
      exerciseUnits: 'imperial' as const,
      exerciseWeightUnit: 'lb',
    };
    expect(
      formatMonthRecord(
        record({
          type: 'volume',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        imperialExercise
      )
    ).toEqual({ newValue: '900 kg', previousValue: '800 kg' });

    expect(
      formatMonthRecord(
        record({
          type: 'distance',
          trackingType: 'distance_duration',
          newRecord: { weight: 0, reps: 0, volume: 0, distanceM: 5000, durationS: 1800 },
          previousBest: {
            weight: 0,
            reps: 0,
            volume: 0,
            date: 1,
            distanceM: 3000,
            durationS: 1200,
          },
        }),
        imperialExercise
      )
    ).toEqual({ newValue: '5 km', previousValue: '3 km' });

    expect(
      formatMonthRecord(
        record({
          type: 'one_rep_max',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        imperialExercise
      )
    ).toEqual({ newValue: '198.4 lb × 10', previousValue: '176.4 lb × 10' });
  });

  it('uses account units for volume and distance with a metric exercise override', () => {
    const imperialAccount = {
      ...metric,
      accountUnits: 'imperial' as const,
      accountWeightUnit: 'lb',
    };
    expect(
      formatMonthRecord(
        record({
          type: 'volume',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        imperialAccount
      )
    ).toEqual({ newValue: '1,984.2 lb', previousValue: '1,763.7 lb' });

    expect(
      formatMonthRecord(
        record({
          type: 'distance',
          trackingType: 'distance_duration',
          newRecord: { weight: 0, reps: 0, volume: 0, distanceM: 5000, durationS: 1800 },
          previousBest: {
            weight: 0,
            reps: 0,
            volume: 0,
            date: 1,
            distanceM: 3000,
            durationS: 1200,
          },
        }),
        imperialAccount
      )
    ).toEqual({ newValue: '3.11 mi', previousValue: '1.86 mi' });

    expect(
      formatMonthRecord(
        record({
          type: 'weight',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        imperialAccount
      )
    ).toEqual({ newValue: '90 kg', previousValue: '80 kg' });

    expect(
      formatMonthRecord(
        record({
          type: 'one_rep_max',
          newRecord: { weight: 90, reps: 10, volume: 900 },
          previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
        }),
        imperialAccount
      )
    ).toEqual({ newValue: '90 kg × 10', previousValue: '80 kg × 10' });
  });
});
