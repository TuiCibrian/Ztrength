import { differenceInCalendarDays, format, type Locale } from 'date-fns';
import type { TFunction } from 'i18next';

export function formatHealthActivityWhen(
  startedAt: number,
  now: Date,
  locale: Locale,
  t: TFunction
): string {
  const date = new Date(startedAt);
  const time = format(date, 'p', { locale });
  const days = differenceInCalendarDays(now, date);
  if (days === 0) {
    return t('healthConnect.activities.whenToday', { time });
  }

  if (days === 1) {
    return t('healthConnect.activities.whenYesterday', { time });
  }

  return t('healthConnect.activities.whenDate', {
    date: format(date, 'PP', { locale }),
    time,
  });
}

export function formatHealthActivityDuration(
  durationS: number,
  t: TFunction,
  formatInteger: (value: number) => string
): string {
  const totalMinutes = Math.max(1, Math.round(durationS / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return t('cardio.durationHoursMinutes', {
      hours: formatInteger(hours),
      minutes: formatInteger(minutes),
    });
  }

  if (hours > 0) {
    return t('cardio.durationHours', { hours: formatInteger(hours) });
  }

  return t('cardio.durationMinutes', { minutes: formatInteger(minutes) });
}
