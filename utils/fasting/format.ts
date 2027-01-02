import { differenceInCalendarDays } from 'date-fns';

export type FastingDayWords = {
  today: string;
  yesterday: string;
  tomorrow: string;
};

export type FastingDurationParts = {
  hours: number;
  minutes: number;
  totalMinutes: number;
};

export const MINUTE_MS = 60_000;

export function fastingClock(elapsedMs: number): string {
  const safeMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const totalMinutes = Math.floor(safeMs / MINUTE_MS);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function fastingTimeLabel(ms: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(ms)
  );
}

export function fastDayRelation(ms: number, now: number): keyof FastingDayWords | 'other' {
  const days = differenceInCalendarDays(new Date(ms), new Date(now));
  if (days === 0) {
    return 'today';
  }

  if (days === -1) {
    return 'yesterday';
  }

  if (days === 1) {
    return 'tomorrow';
  }

  return 'other';
}

export function formatFastMoment(
  ms: number,
  now: number,
  locale: string,
  words: FastingDayWords
): string {
  const relation = fastDayRelation(ms, now);
  const time = fastingTimeLabel(ms, locale);
  if (relation !== 'other') {
    return `${words[relation]}, ${time}`;
  }

  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(
    new Date(ms)
  );
  return `${date}, ${time}`;
}

export function fastingDurationParts(totalMinutes: number): FastingDurationParts {
  const safe = Number.isFinite(totalMinutes) ? Math.max(0, Math.round(totalMinutes)) : 0;
  return {
    hours: Math.floor(safe / 60),
    minutes: safe % 60,
    totalMinutes: safe,
  };
}

export function fastingDateLabel(ms: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}
