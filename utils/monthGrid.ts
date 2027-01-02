import type { Locale } from 'date-fns';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

import type { WeekStart } from '@/utils/trainingProfile';

export interface MonthGridDay {
  date: Date;
  inMonth: boolean;
}

export function monthGridDays(month: Date, weekStartsOn: WeekStart = 0): MonthGridDay[] {
  const first = startOfMonth(month);
  const last = endOfMonth(month);

  return eachDayOfInterval({
    start: startOfWeek(first, { weekStartsOn }),
    end: endOfWeek(last, { weekStartsOn }),
  }).map((date) => ({ date, inMonth: date >= first && date <= last }));
}

export function weekdayDates(reference: Date, weekStartsOn: WeekStart = 0): Date[] {
  const start = startOfWeek(reference, { weekStartsOn });

  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function weekdayInitial(date: Date, locale: Locale): string {
  return format(date, 'EEEEE', { locale }).toLocaleUpperCase(locale.code);
}

export function weekRows<T>(cells: readonly T[]): (T | null)[][] {
  const total = Math.ceil(cells.length / 7) * 7;
  const weeks: (T | null)[][] = [];
  for (let start = 0; start < total; start += 7) {
    weeks.push(Array.from({ length: 7 }, (_, offset) => cells[start + offset] ?? null));
  }

  return weeks;
}
