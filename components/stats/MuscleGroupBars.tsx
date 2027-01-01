import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { muscleLevelColors, muscleLevelOutline } from '@/components/stats/muscleLevels';
import { MUSCLE_GROUP_LABEL_KEYS } from '@/components/stats/muscleSetsCopy';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import {
  MUSCLE_GROUPS,
  type MuscleGroupKey,
  type MuscleGroupPeriodStats,
} from '@/utils/trainingStats/muscles';
import { weeklyTargetSets } from '@/utils/trainingStats/weeklyAverage';

type MuscleGroupBarsProps = {
  stats: MuscleGroupPeriodStats;
  onSelectGroup: (group: MuscleGroupKey) => void;
};

export function MuscleGroupBars({ stats, onSelectGroup }: MuscleGroupBarsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const colors = muscleLevelColors(theme.colors);
  const outline = muscleLevelOutline(theme.colors);
  const target = weeklyTargetSets();
  const maxValue = Math.max(target, ...MUSCLE_GROUPS.map((group) => stats.shown[group].value));
  const targetPercent = (target / maxValue) * 100;
  const rows = MUSCLE_GROUPS.map((group, index) => ({
    group,
    index,
    shown: stats.shown[group],
  })).sort((a, b) => b.shown.value - a.shown.value || a.index - b.index);

  return (
    <GenericCard variant="flat">
      <View className="p-4" testID="muscle-group-bars">
        <View className="mb-4 flex-row items-baseline justify-between gap-3">
          <Text className="text-lg font-semibold text-text-primary">
            {t('muscleSets.weekly.title')}
          </Text>
          <Text className="text-sm tabular-nums text-text-secondary">
            {t('muscleSets.weekly.total', {
              count: stats.totalShown.value,
              value: formatInteger(stats.totalShown.value),
            })}
          </Text>
        </View>

        <View className="gap-4">
          {rows.map(({ group, shown }) => {
            const label = t(MUSCLE_GROUP_LABEL_KEYS[group]);
            const value = formatInteger(shown.value);
            return (
              <Pressable
                key={group}
                accessibilityRole="button"
                accessibilityLabel={t('muscleSets.bars.a11y', { muscle: label, value })}
                onPress={() => onSelectGroup(group)}
                className="gap-1.5 active:opacity-70"
                testID={`muscle-group-${group}`}
              >
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-sm font-medium text-text-primary">{label}</Text>
                  <Text className="text-sm tabular-nums text-text-secondary">{value}</Text>
                </View>
                <View className="relative h-2 overflow-hidden rounded-tag bg-bg-tint">
                  <View
                    testID={`muscle-group-bar-${group}`}
                    className="h-full rounded-tag"
                    style={{
                      width: `${(shown.value / maxValue) * 100}%`,
                      backgroundColor: colors[shown.level],
                      ...(outline ? { borderWidth: 1, borderColor: outline } : null),
                    }}
                  />
                  <View
                    testID="muscle-group-target"
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${targetPercent}%`,
                      width: 1,
                      backgroundColor: theme.colors.text.tertiary,
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </GenericCard>
  );
}
