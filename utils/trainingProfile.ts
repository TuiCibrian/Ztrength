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

export const WEEKS_IN_THREE_MONTHS = 13;
const MONTHS_IN_YEAR = 12;
const MIN_MONTHS_FOR_ALL = 6;

function weekOf(day: number, weekStartsOn: WeekStart): number {
  return startOfWeek(day, { weekStartsOn }).getTime();
}

export function countInMonth(entries: readonly TrainingEntry[], today: number): number {
  return entries.filter((entry) => isSameMonth(entry.day, today)).length;
}

export function weekStreak(
  entries: readonly TrainingEntry[],
  today: number,
  weekStartsOn: WeekStart
): number {
  const trained = new Set(entries.map((entry) => weekOf(entry.day, weekStartsOn)));
  let week = weekOf(today, weekStartsOn);
  if (!trained.has(week)) {
    week = subWeeks(week, 1).getTime();
  }

  let streak = 0;
  while (trained.has(week)) {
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
