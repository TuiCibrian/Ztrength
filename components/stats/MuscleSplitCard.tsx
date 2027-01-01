import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import {
  MuscleRadar,
  muscleRadarAccessibilityLabel,
  type MuscleRadarDatum,
} from '@/components/stats/MuscleRadar';
import { STATS_LEGEND_KEYS } from '@/components/stats/statsCopy';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { StatsPeriod } from '@/utils/trainingStats/periods';

type MuscleSplitCardProps = {
  data: readonly MuscleRadarDatum[];
  period: StatsPeriod;
  hasPrevious: boolean;
  radarSize: number;
  totalSets: number;
  onPress: () => void;
};

export function MuscleSplitCard({
  data,
  period,
  hasPrevious,
  radarSize,
  totalSets,
  onPress,
}: MuscleSplitCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const legend = STATS_LEGEND_KEYS[period];
  const hasData = data.some((item) => item.value > 0 || (item.previous ?? 0) > 0);
  const radarLabel = muscleRadarAccessibilityLabel(data, t, formatDecimal);

  return (
    <GenericCard variant="flat">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${radarLabel}. ${t('stats.radar.openSets')}`}
        onPress={onPress}
        testID="stats-muscle-split"
        className="gap-3 p-4 active:opacity-90"
      >
        <Text className="text-lg font-semibold text-text-primary">{t('stats.radar.title')}</Text>
        {hasData ? (
          <MuscleRadar data={data} size={radarSize} />
        ) : (
          <Text className="py-8 text-center text-sm text-text-secondary" testID="stats-radar-empty">
            {t(totalSets > 0 ? 'stats.radar.unassigned' : 'stats.radar.empty')}
          </Text>
        )}
        <View className="flex-row flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <View className="flex-row items-center gap-2">
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: theme.borderRadius.tag,
                backgroundColor: theme.colors.accent.primary,
              }}
            />
            <Text className="text-xs text-text-secondary">{t(legend.current)}</Text>
          </View>
          {hasPrevious && legend.previous ? (
            <View className="flex-row items-center gap-2">
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: theme.borderRadius.tag,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: theme.colors.text.tertiary,
                }}
              />
              <Text className="text-xs text-text-secondary">{t(legend.previous)}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </GenericCard>
  );
}
