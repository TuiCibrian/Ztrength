import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatWaterInUnits } from '@/utils/water/volume';

const BAR_AREA_HEIGHT = 68;

type WaterWeekChartProps = {
  days: Date[];
  totals: number[];
  elapsedDays: number;
  goalMl: number | null;
  averageMl: number;
  units: Units;
};

export function WaterWeekChart({
  days,
  totals,
  elapsedDays,
  goalMl,
  averageMl,
  units,
}: WaterWeekChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { locale } = useFormatAppNumber();
  const maxValue = Math.max(goalMl ?? 0, ...totals, 1);
  const weekdayLabels = days.map((day) =>
    new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(day)
  );

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="text-base font-semibold text-text-primary">
            {t('nutrition.water.weekTitle')}
          </Text>
          <Text className="text-xs text-text-secondary">
            {t('nutrition.water.weekAverage', {
              value: formatWaterInUnits(locale, averageMl, units),
            })}
          </Text>
        </View>

        <View
          className="flex-row items-end gap-2 border-b border-border-light"
          style={{ height: BAR_AREA_HEIGHT }}
        >
          {days.map((day, index) => {
            const total = totals[index] ?? 0;
            const isElapsed = index < elapsedDays;
            const height = isElapsed
              ? Math.max(0, Math.round((total / maxValue) * BAR_AREA_HEIGHT))
              : 0;
            const reached = goalMl !== null && goalMl > 0 && total >= goalMl;
            return (
              <View
                key={day.getTime()}
                className="h-full flex-1 items-center justify-end"
                testID={`water-week-bar-${index}`}
              >
                {height > 0 ? (
                  <View
                    className="rounded-t-[5px]"
                    style={{
                      height,
                      width: '60%',
                      backgroundColor: theme.colors.status.water,
                      opacity: reached ? 1 : 0.45,
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </View>

        <View className="flex-row gap-2">
          {days.map((day, index) => {
            const isCurrent = index === elapsedDays - 1;
            return (
              <Text
                key={day.getTime()}
                className={`flex-1 text-center text-[11px] ${
                  isCurrent ? 'font-semibold text-text-primary' : 'text-text-tertiary'
                }`}
              >
                {weekdayLabels[index]}
              </Text>
            );
          })}
        </View>
      </View>
    </GenericCard>
  );
}
