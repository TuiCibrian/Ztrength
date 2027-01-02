import type { TrackingContext } from '@/utils/exerciseTracking';
import { workoutDurationMs } from '@/utils/workoutDuration';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

import { isStrengthWorkout } from './day';
import {
  periodRange,
  type PeriodWindow,
  type ResolvedPeriod,
  type StatsPeriod,
  workoutsInWindow,
} from './periods';
import type { StatsWorkout } from './types';
import { shownWorkoutVolumeKg } from './volume';

export type StatsTotals = {
  workouts: number;
  durationMs: number;
  averageDurationMs: number | null;
  volumeKg: number;
  sets: number;
};

export type StatsDifference = {
  workouts: number;
  durationMs: number;
  volumeKg: number;
  sets: number;
};

export type StatsPeriodComparison = {
  period: StatsPeriod;
  range: ResolvedPeriod;
  totals: StatsTotals;
  previous: { range: PeriodWindow; totals: StatsTotals } | null;
  difference: StatsDifference | null;
};

export function countWorkingSets(workouts: readonly StatsWorkout[]): number {
  let total = 0;
  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    for (const block of workout.exercises) {
      for (const set of block.sets) {
        if (isWorkingSet(set)) {
          total += 1;
        }
      }
    }
  }

  return total;
}

export function summarizeTotals(
  workouts: readonly StatsWorkout[],
  context: TrackingContext = {}
): StatsTotals {
  let count = 0;
  let durationMs = 0;
  let durationCount = 0;
  let volumeKg = 0;
  let sets = 0;

  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    count += 1;
    const duration = workoutDurationMs(workout);
    if (duration > 0) {
      durationMs += duration;
      durationCount += 1;
    }

    volumeKg += shownWorkoutVolumeKg(workout, context);
    for (const block of workout.exercises) {
      for (const set of block.sets) {
        if (isWorkingSet(set)) {
          sets += 1;
        }
      }
    }
  }

  return {
    workouts: count,
    durationMs,
    averageDurationMs: durationCount > 0 ? durationMs / durationCount : null,
    volumeKg,
    sets,
  };
}

export function differenceBetweenTotals(
  current: StatsTotals,
  previous: StatsTotals
): StatsDifference {
  return {
    workouts: current.workouts - previous.workouts,
    durationMs: current.durationMs - previous.durationMs,
    volumeKg: current.volumeKg - previous.volumeKg,
    sets: current.sets - previous.sets,
  };
}

export function comparePeriodTotals({
  workouts,
  period,
  today,
  context = {},
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
  context?: TrackingContext;
}): StatsPeriodComparison {
  const range = periodRange(period, today);
  const totals = summarizeTotals(workoutsInWindow(workouts, range.current), context);

  if (!range.previous) {
    return { period, range, totals, previous: null, difference: null };
  }

  const previousTotals = summarizeTotals(workoutsInWindow(workouts, range.previous), context);
  return {
    period,
    range,
    totals,
    previous: { range: range.previous, totals: previousTotals },
    difference: differenceBetweenTotals(totals, previousTotals),
  };
}
