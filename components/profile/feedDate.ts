import { differenceInCalendarDays, format, type Locale } from 'date-fns';

export function feedDateLabel({
  date,
  today,
  locale,
  todayLabel,
  yesterdayLabel,
}: {
  date: Date;
  today: number;
  locale: Locale;
  todayLabel: string;
  yesterdayLabel: string;
}): string {
  const daysAgo = differenceInCalendarDays(today, date);
  let day: string;
  if (daysAgo === 0) {
    day = todayLabel;
  } else if (daysAgo === 1) {
    day = yesterdayLabel;
  } else if (daysAgo > 1 && daysAgo < 7) {
    const weekday = format(date, 'EEEE', { locale });
    day = weekday.charAt(0).toLocaleUpperCase() + weekday.slice(1);
  } else {
    day = format(date, 'd MMM yyyy', { locale });
  }

  return `${day}, ${format(date, 'p', { locale })}`;
}
