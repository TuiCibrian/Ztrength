import { isSameLocalCalendarDay } from '@/utils/calendarDate';
import { parseTimezoneOffsetMinutes } from '@/utils/timezone';

export function logMomentForDay(day: Date, now: Date): number {
  if (isSameLocalCalendarDay(day, now)) {
    return now.getTime();
  }

  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0, 0).getTime();
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatWaterLogTime(loggedAt: number, timezone: string): string {
  const offsetMinutes = parseTimezoneOffsetMinutes(timezone);
  if (offsetMinutes === null) {
    const local = new Date(loggedAt);
    return `${pad(local.getHours())}:${pad(local.getMinutes())}`;
  }

  const shifted = new Date(loggedAt + offsetMinutes * 60_000);
  return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}
