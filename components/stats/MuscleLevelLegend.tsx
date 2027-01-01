import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { muscleLevelColors, muscleLevelOutline } from '@/components/stats/muscleLevels';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { weeklyLevelRanges } from '@/utils/trainingStats/weeklyAverage';

export function MuscleLevelLegend() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const colors = muscleLevelColors(theme.colors);
  const outline = muscleLevelOutline(theme.colors);
  const items = [
    { level: 'none' as const, label: t('muscleSets.legend.zero') },
    ...weeklyLevelRanges().map((range) => ({
      level: range.level,
      label:
        range.to === null
          ? t('muscleSets.legend.moreThan', { value: formatInteger(range.from - 1) })
          : t('muscleSets.legend.range', {
              from: formatInteger(range.from),
              to: formatInteger(range.to),
            }),
    })),
  ];

  return (
    <View
      className="mt-3 flex-row flex-wrap items-center justify-center gap-x-4 gap-y-2"
      testID="muscle-level-legend"
    >
      {items.map((item) => (
        <View
          key={item.level}
          className="flex-row items-center gap-1.5"
          testID={`muscle-legend-${item.level}`}
        >
          <View
            className="h-3 w-3 rounded-tag"
            style={{
              backgroundColor: colors[item.level],
              ...(outline ? { borderWidth: 1, borderColor: outline } : null),
            }}
          />
          <Text className="text-xs text-text-secondary">{item.label}</Text>
        </View>
      ))}
    </View>
  );
}
