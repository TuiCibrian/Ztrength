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
  strengthWorkoutIds: string[];
  sportWorkoutIds: string[];
  sportActivity: string | null;
  isRestDay: boolean;
  showsRestMark: boolean;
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

function isStrengthEntry(entry: Entry): boolean {
  return isStrengthWorkout({
    completedAt: entry.completedAt ?? entry.startedAt,
    type: entry.type ?? null,
    activity: entry.activity ?? null,
  });
}

export function monthsSinceFirstWorkout(entries: readonly Entry[], today: number): number {
  const first = entries.reduce((earliest, entry) => Math.min(earliest, entry.day), today);

  return differenceInCalendarMonths(today, first) + 1;
}

export function buildCalendarMonths({
  entries,
  today,
  weekStartsOn,
  months,
  restDays,
}: {
  entries: readonly Entry[];
  today: number;
  weekStartsOn: WeekStart;
  months: number;
  restDays?: ReadonlySet<number>;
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
      const strengthWorkoutIds = trained
        .filter((entry) => isStrengthEntry(entry))
        .map((entry) => entry.id);
      const sportWorkoutIds = trained
        .filter((entry) => !isStrengthEntry(entry))
        .map((entry) => entry.id);
      const firstSport = trained.find((entry) => !isStrengthEntry(entry));
      const isRestDay = restDays?.has(day) ?? false;

      return {
        day,
        isToday: day === today,
        workoutIds: trained.map((entry) => entry.id),
        strengthWorkoutIds,
        sportWorkoutIds,
        sportActivity: firstSport?.activity ?? null,
        isRestDay,
        showsRestMark: isRestDay && trained.length === 0,
      };
    });

    const strengthCount = days.reduce((total, day) => total + day.strengthWorkoutIds.length, 0);
    return {
      start: start.getTime(),
      count: strengthCount,
      cells: [...Array.from({ length: leading }, () => null), ...days],
    };
  });
}
