import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type { CalendarDay, CalendarMonth } from '@/components/workout/calendar/calendarGrid';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { weekdayDates, weekdayInitial, weekRows } from '@/utils/monthGrid';
import type { WeekStart } from '@/utils/trainingProfile';

type CalendarMonthGridProps = {
  month: CalendarMonth;
  weekStartsOn: WeekStart;
  onSelectDay: (day: CalendarDay) => void;
};

function DayCell({
  day,
  onSelectDay,
}: {
  day: CalendarDay;
  onSelectDay: (day: CalendarDay) => void;
}) {
  const { t } = useTranslation();
  const locale = useDateFnsLocale();
  const { formatInteger } = useFormatAppNumber();
  const trained = day.workoutIds.length > 0;
  const circle = (
    <View
      className={`h-10 w-10 items-center justify-center rounded-full ${trained ? 'bg-text-primary' : ''} ${day.isToday ? 'border-2 border-text-secondary' : ''}`}
    >
      <Text
        className={`text-sm font-semibold tabular-nums ${trained ? 'text-bg-primary' : 'text-text-primary'}`}
      >
        {formatInteger(new Date(day.day).getDate())}
      </Text>
    </View>
  );

  if (!trained) {
    return circle;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('profileHome.trainedDay', {
        date: format(day.day, 'PPPP', { locale }),
        count: day.workoutIds.length,
      })}
      onPress={() => onSelectDay(day)}
      className="active:opacity-70"
      testID={`calendar-day-${format(day.day, 'yyyy-MM-dd')}`}
    >
      {circle}
    </Pressable>
  );
}

export function CalendarMonthGrid({ month, weekStartsOn, onSelectDay }: CalendarMonthGridProps) {
  const { t } = useTranslation();
  const locale = useDateFnsLocale();
  const title = format(month.start, 'LLLL yyyy', { locale });

  return (
    <View className="gap-2 px-4" testID={`calendar-month-${format(month.start, 'yyyy-MM')}`}>
      <View className="flex-row flex-wrap items-baseline gap-x-3">
        <Text accessibilityRole="header" className="grow text-lg font-bold text-text-primary">
          {title.charAt(0).toLocaleUpperCase() + title.slice(1)}
        </Text>
        <Text className="text-sm tabular-nums text-text-secondary">
          {t('profileHome.monthCount', { count: month.count })}
        </Text>
      </View>
      <View className="flex-row">
        {weekdayDates(new Date(month.start), weekStartsOn === 1 ? 1 : 0).map((date) => (
          <View key={date.getDay()} className="flex-1 items-center">
            <Text className="text-xs text-text-tertiary">{weekdayInitial(date, locale)}</Text>
          </View>
        ))}
      </View>
      <View>
        {weekRows(month.cells).map((week, weekIndex) => (
          <View key={weekIndex} className="flex-row">
            {week.map((cell, cellIndex) => (
              <View
                key={cell?.day ?? `empty-${weekIndex}-${cellIndex}`}
                className="h-11 flex-1 items-center justify-center"
              >
                {cell ? <DayCell day={cell} onSelectDay={onSelectDay} /> : null}
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
