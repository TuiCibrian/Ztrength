import type { Locale } from 'date-fns';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { weekdayDates, weekdayInitial, weekRows } from '@/utils/monthGrid';
import type { WeekStart } from '@/utils/trainingProfile';
import type { MonthTrainingDay } from '@/utils/trainingStats/monthReport';

type MonthReportCalendarCardProps = {
  grid: readonly MonthTrainingDay[];
  month: number;
  locale: Locale;
  weekStartsOn: WeekStart;
  workoutCountByDay: ReadonlyMap<number, number>;
  onPressDay: (day: number) => void;
};

export function MonthReportCalendarCard({
  grid,
  month,
  locale,
  weekStartsOn,
  workoutCountByDay,
  onPressDay,
}: MonthReportCalendarCardProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const renderDayCell = (cell: MonthTrainingDay) => {
    if (!cell.inMonth) {
      return null;
    }

    const dayNumber = formatInteger(new Date(cell.day).getDate());
    if (!cell.trained) {
      return (
        <View className="h-10 w-10 items-center justify-center rounded-full">
          <Text className="text-sm font-semibold tabular-nums text-text-primary">{dayNumber}</Text>
        </View>
      );
    }

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('monthReport.trainedDay', {
          date: format(cell.day, 'PPPP', { locale }),
          count: workoutCountByDay.get(cell.day) ?? 0,
        })}
        onPress={() => onPressDay(cell.day)}
        className="h-10 w-10 items-center justify-center rounded-full bg-text-primary active:opacity-70"
        testID={`month-calendar-day-${format(cell.day, 'yyyy-MM-dd')}`}
      >
        <Text className="text-sm font-semibold tabular-nums text-bg-primary">{dayNumber}</Text>
      </Pressable>
    );
  };

  return (
    <GenericCard variant="flat">
      <View className="p-4" testID="month-calendar">
        <Text className="mb-3 text-base font-semibold text-text-primary">
          {t('monthReport.trainedDays')}
        </Text>
        <View className="flex-row">
          {weekdayDates(new Date(month), weekStartsOn).map((date) => (
            <View key={date.getTime()} className="flex-1 items-center pb-2">
              <Text className="text-xs text-text-tertiary">{weekdayInitial(date, locale)}</Text>
            </View>
          ))}
        </View>
        <View>
          {weekRows(grid).map((week, weekIndex) => (
            <View key={weekIndex} className="flex-row">
              {week.map((cell, cellIndex) => (
                <View
                  key={cell?.day ?? `empty-${weekIndex}-${cellIndex}`}
                  className="h-11 flex-1 items-center justify-center"
                >
                  {cell ? renderDayCell(cell) : null}
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    </GenericCard>
  );
}
