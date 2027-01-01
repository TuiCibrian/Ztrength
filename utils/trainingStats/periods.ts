import { addDays, differenceInCalendarDays, subDays, subMonths, subYears } from 'date-fns';

import { isFinishedWorkout, localDayOf, workoutDay } from './day';
import type { StatsWorkout } from './types';

export type StatsPeriod = '30d' | '3m' | '1y' | 'all';

export const STATS_PERIODS: readonly StatsPeriod[] = ['30d', '3m', '1y', 'all'];

export type PeriodWindow = {
  start: number | null;
  endExclusive: number;
};

export type DayWindow = {
  start: number;
  endExclusive: number;
};

export type ResolvedPeriod = {
  period: StatsPeriod;
  current: PeriodWindow;
  previous: DayWindow | null;
};

export function periodRange(period: StatsPeriod, today: number): ResolvedPeriod {
  const todayDay = localDayOf(today);
  const endExclusive = addDays(new Date(todayDay), 1).getTime();

  if (period === 'all') {
    return { period, current: { start: null, endExclusive }, previous: null };
  }

  if (period === '30d') {
    const start = subDays(new Date(endExclusive), 30).getTime();
    const previousStart = subDays(new Date(start), 30).getTime();
    return {
      period,
      current: { start, endExclusive },
      previous: { start: previousStart, endExclusive: start },
    };
  }

  if (period === '3m') {
    const start = subMonths(new Date(endExclusive), 3).getTime();
    const previousStart = subMonths(new Date(start), 3).getTime();
    return {
      period,
      current: { start, endExclusive },
      previous: { start: previousStart, endExclusive: start },
    };
  }

  const start = subYears(new Date(endExclusive), 1).getTime();
  const previousStart = subYears(new Date(start), 1).getTime();
  return {
    period,
    current: { start, endExclusive },
    previous: { start: previousStart, endExclusive: start },
  };
}

export function isDayInWindow(day: number, window: PeriodWindow | DayWindow): boolean {
  if (window.start !== null && day < window.start) {
    return false;
  }

  return day < window.endExclusive;
}

export function workoutsInWindow(
  workouts: readonly StatsWorkout[],
  window: PeriodWindow | DayWindow
): StatsWorkout[] {
  return workouts.filter(
    (workout) => isFinishedWorkout(workout) && isDayInWindow(workoutDay(workout), window)
  );
}

export function firstFinishedWorkoutDay(workouts: readonly StatsWorkout[]): number | null {
  let first: number | null = null;
  for (const workout of workouts) {
    if (!isFinishedWorkout(workout)) {
      continue;
    }

    const day = workoutDay(workout);
    if (first === null || day < first) {
      first = day;
    }
  }

  return first;
}

export function periodWeeks({
  period,
  today,
  firstWorkoutDay,
}: {
  period: StatsPeriod;
  today: number;
  firstWorkoutDay: number | null;
}): number {
  const range = periodRange(period, today);
  const endExclusive = range.current.endExclusive;

  if (period === 'all') {
    if (firstWorkoutDay === null) {
      return 1;
    }

    return Math.max(
      1,
      differenceInCalendarDays(new Date(endExclusive), new Date(firstWorkoutDay)) / 7
    );
  }

  const start = range.current.start as number;
  if (firstWorkoutDay !== null && firstWorkoutDay >= start && firstWorkoutDay < endExclusive) {
    const elapsed = differenceInCalendarDays(new Date(endExclusive), new Date(firstWorkoutDay));
    return Math.max(1, elapsed / 7);
  }

  const days = differenceInCalendarDays(new Date(endExclusive), new Date(start));
  return Math.max(1, days / 7);
}
