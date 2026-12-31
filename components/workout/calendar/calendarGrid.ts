import {
  addDays,
  differenceInCalendarMonths,
  getDay,
  getDaysInMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';

import type { WeekStart } from '@/utils/trainingProfile';

export type CalendarDay = {
  day: number;
  isToday: boolean;
  workoutIds: string[];
};

export type CalendarMonth = {
  start: number;
  count: number;
  cells: (CalendarDay | null)[];
};

type Entry = { id: string; day: number; startedAt: number };

export function monthsSinceFirstWorkout(entries: readonly Entry[], today: number): number {
  const first = entries.reduce((earliest, entry) => Math.min(earliest, entry.day), today);

  return differenceInCalendarMonths(today, first) + 1;
}

export function buildCalendarMonths({
  entries,
  today,
  weekStartsOn,
  months,
}: {
  entries: readonly Entry[];
  today: number;
  weekStartsOn: WeekStart;
  months: number;
}): CalendarMonth[] {
  const byDay = new Map<number, Entry[]>();
  for (const entry of entries) {
    byDay.set(entry.day, [...(byDay.get(entry.day) ?? []), entry]);
  }

  return Array.from({ length: months }, (_, index) => {
    const start = subMonths(startOfMonth(today), index);
    const leading = (getDay(start) - weekStartsOn + 7) % 7;
    const days = Array.from({ length: getDaysInMonth(start) }, (__, offset) => {
      const day = addDays(start, offset).getTime();
      const trained = [...(byDay.get(day) ?? [])].sort((a, b) => a.startedAt - b.startedAt);

      return { day, isToday: day === today, workoutIds: trained.map((entry) => entry.id) };
    });

    return {
      start: start.getTime(),
      count: days.reduce((total, day) => total + day.workoutIds.length, 0),
      cells: [...Array.from({ length: leading }, () => null), ...days],
    };
  });
}
