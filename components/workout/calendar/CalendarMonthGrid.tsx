import { format } from 'date-fns';
import { Activity } from 'lucide-react-native';
import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import type { CalendarDay, CalendarMonth } from '@/components/workout/calendar/calendarGrid';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { activityIcon } from '@/utils/activityCatalogue';
import { weekdayDates, weekdayInitial, weekRows } from '@/utils/monthGrid';
import type { WeekStart } from '@/utils/trainingProfile';

type CalendarMonthGridProps = {
  month: CalendarMonth;
  weekStartsOn: WeekStart;
  selectedDay?: number;
  showLegend?: boolean;
  onSelectDay: (day: CalendarDay) => void;
};

function DayCell({
  day,
  selected,
  onSelectDay,
}: {
  day: CalendarDay;
  selected: boolean;
  onSelectDay: (day: CalendarDay) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const { formatInteger } = useFormatAppNumber();
  const iso = format(day.day, 'yyyy-MM-dd');
  const dateLabel = format(day.day, 'PPPP', { locale });
  const hasStrength = day.strengthWorkoutIds.length > 0;
  const hasSport = day.sportWorkoutIds.length > 0;
  const showRest = day.showsRestMark;

  let accessibilityLabel = dateLabel;
  if (hasStrength) {
    accessibilityLabel = t('profileHome.trainedDay', {
      date: dateLabel,
      count: day.strengthWorkoutIds.length,
    });
  } else if (showRest) {
    accessibilityLabel = `${dateLabel}, ${t('profileHome.calendarRest')}`;
  } else if (hasSport) {
    accessibilityLabel = `${dateLabel}, ${t('profileHome.calendarSport')}`;
  }

  if (hasStrength && hasSport) {
    accessibilityLabel = `${accessibilityLabel}, ${t('profileHome.calendarSport')}`;
  }

  const circleStyle = {
    ...(hasStrength ? { backgroundColor: theme.colors.text.primary } : null),
    ...(showRest
      ? {
          borderWidth: 1.5,
          borderStyle: 'dashed' as const,
          borderColor: theme.colors.status.info,
        }
      : null),
  };
  let ringStyle: ViewStyle | null = null;
  if (day.isToday) {
    ringStyle = { borderWidth: 2, borderColor: theme.colors.status.green, padding: 2 };
  } else if (selected) {
    ringStyle = { borderWidth: 2, borderColor: theme.colors.accent.primary, padding: 2 };
  }

  let textClassName = 'text-sm font-semibold tabular-nums text-text-primary';
  if (hasStrength) {
    textClassName = 'text-sm font-semibold tabular-nums text-bg-primary';
  } else if (showRest) {
    textClassName = 'text-sm font-semibold tabular-nums';
  }

  let markerTestID: string | undefined;
  if (hasStrength) {
    markerTestID = `calendar-trained-${iso}`;
  } else if (showRest) {
    markerTestID = `calendar-rest-${iso}`;
  }

  const sportColor = hasStrength ? theme.colors.background.primary : theme.colors.text.secondary;
  const circle = (
    <View
      testID={markerTestID}
      className="h-9 w-9 items-center justify-center rounded-full"
      style={circleStyle}
    >
      <Text
        className={textClassName}
        style={showRest ? { color: theme.colors.status.info } : undefined}
      >
        {formatInteger(new Date(day.day).getDate())}
      </Text>
      {hasSport ? (
        <View
          testID={`calendar-sport-${iso}`}
          style={{ position: 'absolute', right: 1, bottom: 1 }}
        >
          {createElement(activityIcon(day.sportActivity), {
            size: 12,
            color: sportColor,
          })}
        </View>
      ) : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={() => onSelectDay(day)}
      className="active:opacity-70"
      testID={`calendar-day-${iso}`}
    >
      {ringStyle ? (
        <View className="items-center justify-center rounded-full" style={ringStyle}>
          {circle}
        </View>
      ) : (
        circle
      )}
    </Pressable>
  );
}

export function CalendarMonthGrid({
  month,
  weekStartsOn,
  selectedDay,
  showLegend = true,
  onSelectDay,
}: CalendarMonthGridProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useDateFnsLocale();
  const title = format(month.start, 'LLLL yyyy', { locale });
  const hasSport = month.cells.some((cell) => (cell?.sportWorkoutIds.length ?? 0) > 0);

  return (
    <View className="px-4">
      <GenericCard variant="flat">
        <View className="gap-3 p-4" testID={`calendar-month-${format(month.start, 'yyyy-MM')}`}>
          <Text accessibilityRole="header" className="text-base font-semibold text-text-primary">
            {title.charAt(0).toLocaleUpperCase(locale.code) + title.slice(1)}
          </Text>
          <View className="flex-row">
            {weekdayDates(new Date(month.start), weekStartsOn).map((date) => (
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
                    {cell ? (
                      <DayCell
                        day={cell}
                        selected={cell.day === selectedDay}
                        onSelectDay={onSelectDay}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
          {showLegend ? (
            <View
              className="mt-1 flex-row flex-wrap items-center justify-center gap-x-4 gap-y-1"
              testID="calendar-legend"
            >
              <View className="flex-row items-center gap-1.5">
                <View className="h-2.5 w-2.5 rounded-tag bg-text-primary" />
                <Text className="text-xs text-text-secondary">
                  {t('profileHome.calendarTrained')}
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <View
                  className="h-2.5 w-2.5 rounded-tag"
                  style={{
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: theme.colors.status.info,
                  }}
                />
                <Text className="text-xs text-text-secondary">{t('profileHome.calendarRest')}</Text>
              </View>
              {hasSport ? (
                <View className="flex-row items-center gap-1.5">
                  <Activity size={12} color={theme.colors.text.secondary} />
                  <Text className="text-xs text-text-secondary">
                    {t('profileHome.calendarSport')}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </GenericCard>
    </View>
  );
}
