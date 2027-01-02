import { localCalendarDayPlusDays } from '@/utils/calendarDate';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export function weekDaysFromMonday(date: Date): Date[] {
  const monday = localCalendarDayPlusDays(date, -jsDayToWeekdayIndex(date.getDay()));
  return Array.from({ length: 7 }, (_, index) => localCalendarDayPlusDays(monday, index));
}

export function weekElapsedDays(date: Date): number {
  return jsDayToWeekdayIndex(date.getDay()) + 1;
}
