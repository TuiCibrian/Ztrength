import { subMonths, subYears } from 'date-fns';

import { MS_PER_SOLAR_DAY, utcNormalizedDayKey } from '@/utils/calendarDate';

export type MeasurementRange = '3m' | '1y' | 'all';

export type DayEntry<T> = {
  dayKey: number;
  record: T;
  ids: string[];
  updatedAt: number;
};

type DatedRecord = { id: string; date: number; timezone?: string | null; updatedAt: number };

export const HISTORY_PAGE_SIZE = 30;
export const CHART_MAX_POINTS = 60;

const X_PADDING_SHARE = 0.02;

export function latestPerDay<T extends DatedRecord>(newestFirst: readonly T[]): DayEntry<T>[] {
  const byDay = new Map<number, DayEntry<T>>();

  for (const record of newestFirst) {
    const dayKey = utcNormalizedDayKey(record.date, record.timezone);
    const entry = byDay.get(dayKey);
    if (entry) {
      entry.ids.push(record.id);
    } else {
      byDay.set(dayKey, { dayKey, record, ids: [record.id], updatedAt: record.updatedAt });
    }
  }

  return [...byDay.values()].sort((a, b) => b.dayKey - a.dayKey);
}

export function entriesInRange<T extends { dayKey: number }>(
  entries: readonly T[],
  range: MeasurementRange,
  today: number
): T[] {
  if (range === 'all') {
    return [...entries];
  }

  const start = range === '3m' ? subMonths(today, 3) : subYears(today, 1);
  const cutoff = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());

  return entries.filter((entry) => entry.dayKey >= cutoff);
}

export function downsample<T>(items: readonly T[], max: number = CHART_MAX_POINTS): T[] {
  if (items.length <= max) {
    return [...items];
  }

  const step = (items.length - 1) / (max - 1);

  return Array.from({ length: max }, (_, index) => items[Math.round(index * step)]);
}

export function chartScale(points: readonly { x: number; y: number }[]) {
  const ys = points.map((point) => point.y);
  const low = Math.min(...ys);
  const high = Math.max(...ys);
  const padding = Math.max((high - low) * 0.15, 1);
  const min = Math.floor(low - padding);
  let max = Math.ceil(high + padding);
  if ((max - min) % 2 !== 0) {
    max += 1;
  }

  const first = points[0].x;
  const last = points[points.length - 1].x;
  const xPadding = first === last ? MS_PER_SOLAR_DAY : (last - first) * X_PADDING_SHARE;

  return {
    yDomain: [min, max] as [number, number],
    yTicks: [max, (min + max) / 2, min],
    xDomain: [first - xPadding, last + xPadding] as [number, number],
  };
}

export function evenTicks([from, to]: [number, number], count = 13): { x: number }[] {
  return Array.from({ length: count }, (_, index) => ({
    x: from + ((to - from) * index) / (count - 1),
  }));
}

export function monthTicks([from, to]: [number, number]): { x: number }[] {
  const start = new Date(from);
  const ticks: { x: number }[] = [];

  for (let offset = 0; ; offset++) {
    const x = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1);

    if (x > to) {
      return ticks;
    }

    if (x >= from) {
      ticks.push({ x });
    }
  }
}

export function localDateFromDayKey(dayKey: number): Date {
  const date = new Date(dayKey);

  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function formatDayKey(dayKey: number, locale: string, withYear = true): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(dayKey);
}
