import { localDayStartMs, wallClockDateInTimezone } from '@/utils/calendarDate';

import type { StatsWorkout } from './types';

export function localDayOf(ms: number): number {
  return localDayStartMs(new Date(ms));
}

export function isFinishedWorkout(workout: Pick<StatsWorkout, 'completedAt'>): boolean {
  return typeof workout.completedAt === 'number' && Number.isFinite(workout.completedAt);
}

export function isStrengthWorkout(
  workout: Pick<StatsWorkout, 'completedAt' | 'type' | 'activity'>
): boolean {
  return isFinishedWorkout(workout) && workout.type !== 'cardio' && !workout.activity;
}

export function workoutDay(workout: Pick<StatsWorkout, 'startedAt' | 'timezone'>): number {
  if (!Number.isFinite(workout.startedAt)) {
    return 0;
  }

  return localDayStartMs(wallClockDateInTimezone(workout.startedAt, workout.timezone));
}
