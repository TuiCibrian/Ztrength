import {
  addMonths,
  addWeeks,
  differenceInCalendarMonths,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';

import { countStrengthWorkoutsInWeek } from '@/utils/weeklyWorkoutProgress';

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type ChartRange = '3m' | '1y' | 'all';

export type TrainingEntry = {
  id: string;
  day: number;
  durationMinutes: number;
  volumeKg: number;
};

export type TrainingTotals = {
  durationMinutes: number;
  volumeKg: number;
  reps: number;
};

export type TrainingBucket = TrainingTotals & { start: number };

export type ConsistencyGoalPeriod = {
  targetSessionsPerWeek: number;
  createdAt: number;
  effectiveUntil?: number | null;
};

export type WeekStreakOptions = {
  consistencyGoals?: readonly ConsistencyGoalPeriod[];
  goalSessionsPerWeek?: number | null;
};

export const WEEKS_IN_THREE_MONTHS = 13;
const MONTHS_IN_YEAR = 12;
const MIN_MONTHS_FOR_ALL = 6;

export function weekStartOf(day: number, weekStartsOn: WeekStart): number {
  return startOfWeek(day, { weekStartsOn }).getTime();
}

function weekOf(day: number, weekStartsOn: WeekStart): number {
  return weekStartOf(day, weekStartsOn);
}

export function countInMonth(entries: readonly TrainingEntry[], today: number): number {
  return entries.filter((entry) => isSameMonth(entry.day, today)).length;
}

function validGoal(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function presentWeeklyGoal(
  consistencyGoals: readonly ConsistencyGoalPeriod[] = []
): number | null {
  let active: ConsistencyGoalPeriod | null = null;
  let latest: ConsistencyGoalPeriod | null = null;
  for (const goal of consistencyGoals) {
    if (!validGoal(goal.targetSessionsPerWeek)) {
      continue;
    }

    if (!latest || goal.createdAt >= latest.createdAt) {
      latest = goal;
    }

    if (goal.effectiveUntil == null && (!active || goal.createdAt >= active.createdAt)) {
      active = goal;
    }
  }

  return active?.targetSessionsPerWeek ?? latest?.targetSessionsPerWeek ?? null;
}

export function goalSessionsForWeek(
  weekStart: number,
  weekStartsOn: WeekStart,
  options: WeekStreakOptions = {}
): number {
  const present = validGoal(options.goalSessionsPerWeek)
    ? options.goalSessionsPerWeek
    : (presentWeeklyGoal(options.consistencyGoals) ?? 1);
  let stored: ConsistencyGoalPeriod | null = null;
  for (const goal of options.consistencyGoals ?? []) {
    if (!validGoal(goal.targetSessionsPerWeek)) {
      continue;
    }

    const goalWeek = weekOf(goal.createdAt, weekStartsOn);
    if (goalWeek <= weekStart && (!stored || goal.createdAt >= stored.createdAt)) {
      stored = goal;
    }
  }

  return stored?.targetSessionsPerWeek ?? present;
}

export function weeklyGoalForDay(
  day: number,
  weekStartsOn: WeekStart,
  consistencyGoals: readonly ConsistencyGoalPeriod[] = []
): number | null {
  const present = presentWeeklyGoal(consistencyGoals);
  if (present === null) {
    return null;
  }

  return goalSessionsForWeek(weekStartOf(day, weekStartsOn), weekStartsOn, {
    consistencyGoals,
    goalSessionsPerWeek: present,
  });
}

export function weekStreak(
  entries: readonly TrainingEntry[],
  today: number,
  weekStartsOn: WeekStart,
  options: WeekStreakOptions = {}
): number {
  const workouts = entries.map((entry) => ({
    startedAt: entry.day,
    completedAt: entry.day,
    timezone: null,
    type: null,
    activity: null,
  }));

  const meets = (week: number) =>
    countStrengthWorkoutsInWeek(workouts, week, weekStartsOn) >=
    goalSessionsForWeek(week, weekStartsOn, options);

  let week = weekOf(today, weekStartsOn);
  let streak = 0;
  if (!meets(week)) {
    week = subWeeks(week, 1).getTime();
  }

  while (meets(week)) {
    streak += 1;
    week = subWeeks(week, 1).getTime();
  }

  return streak;
}

export function isMonthlyRange(range: ChartRange): boolean {
  return range !== '3m';
}

export function rangeStart(
  entries: readonly TrainingEntry[],
  range: ChartRange,
  today: number,
  weekStartsOn: WeekStart
): number {
  if (range === '3m') {
    return subWeeks(weekOf(today, weekStartsOn), WEEKS_IN_THREE_MONTHS - 1).getTime();
  }

  const month = startOfMonth(today);
  if (range === '1y') {
    return subMonths(month, MONTHS_IN_YEAR - 1).getTime();
  }

  const first = entries.reduce((earliest, entry) => Math.min(earliest, entry.day), today);
  const fallback = subMonths(month, MIN_MONTHS_FOR_ALL - 1).getTime();

  return Math.min(startOfMonth(first).getTime(), fallback);
}

export function buildBuckets({
  entries,
  range,
  today,
  weekStartsOn,
  repsByWorkout,
}: {
  entries: readonly TrainingEntry[];
  range: ChartRange;
  today: number;
  weekStartsOn: WeekStart;
  repsByWorkout?: ReadonlyMap<string, number>;
}): TrainingBucket[] {
  const monthly = isMonthlyRange(range);
  const first = rangeStart(entries, range, today, weekStartsOn);
  const count = monthly ? differenceInCalendarMonths(today, first) + 1 : WEEKS_IN_THREE_MONTHS;
  const keyOf = (day: number) =>
    monthly ? startOfMonth(day).getTime() : weekOf(day, weekStartsOn);
  const buckets = Array.from({ length: count }, (_, index) => ({
    start: (monthly ? addMonths(first, index) : addWeeks(first, index)).getTime(),
    durationMinutes: 0,
    volumeKg: 0,
    reps: 0,
  }));
  const byStart = new Map(buckets.map((bucket) => [bucket.start, bucket]));

  for (const entry of entries) {
    const bucket = byStart.get(keyOf(entry.day));
    if (!bucket) {
      continue;
    }

    bucket.durationMinutes += entry.durationMinutes;
    bucket.volumeKg += entry.volumeKg;
    bucket.reps += repsByWorkout?.get(entry.id) ?? 0;
  }

  return buckets;
}

export function weekTotals(
  entries: readonly TrainingEntry[],
  today: number,
  weekStartsOn: WeekStart,
  repsByWorkout?: ReadonlyMap<string, number>
): TrainingTotals {
  const week = weekOf(today, weekStartsOn);
  const totals = { durationMinutes: 0, volumeKg: 0, reps: 0 };

  for (const entry of entries) {
    if (weekOf(entry.day, weekStartsOn) !== week) {
      continue;
    }

    totals.durationMinutes += entry.durationMinutes;
    totals.volumeKg += entry.volumeKg;
    totals.reps += repsByWorkout?.get(entry.id) ?? 0;
  }

  return totals;
}

export function niceAxisMax(value: number): number {
  if (value <= 0) {
    return 4;
  }

  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 4, 5, 10].find((candidate) => candidate * magnitude >= value) ?? 10;

  return step * magnitude;
}
