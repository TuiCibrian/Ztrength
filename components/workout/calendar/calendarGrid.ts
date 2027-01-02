import {
  addDays,
  differenceInCalendarMonths,
  getDay,
  getDaysInMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';

import type { WeekStart } from '@/utils/trainingProfile';
import { isStrengthWorkout } from '@/utils/trainingStats/day';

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

type Entry = {
  id: string;
  day: number;
  startedAt: number;
  completedAt?: number | null;
  type?: string | null;
  activity?: string | null;
};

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

    const strengthCount = entries.filter(
      (entry) =>
        isStrengthWorkout({
          completedAt: entry.completedAt ?? entry.startedAt,
          type: entry.type ?? null,
          activity: entry.activity ?? null,
        }) && days.some((day) => day.day === entry.day)
    ).length;
    return {
      start: start.getTime(),
      count: strengthCount,
      cells: [...Array.from({ length: leading }, () => null), ...days],
    };
  });
}
