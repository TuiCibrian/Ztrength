import { Droplet, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { formatWaterInUnits } from '@/utils/water/volume';

type WaterWidgetPreviewProps = {
  drunkMl: number;
  goalMl: number;
};

export function WaterWidgetPreview({ drunkMl, goalMl }: WaterWidgetPreviewProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();
  const drunkLabel = formatWaterInUnits(locale, drunkMl, units);
  const goalLabel =
    goalMl > 0
      ? t('nutrition.water.ofGoal', { goal: formatWaterInUnits(locale, goalMl, units) })
      : t('nutrition.water.setGoal');
  const progress = goalMl > 0 ? Math.min(100, Math.max(0, (drunkMl / goalMl) * 100)) : 0;

  return (
    <View
      accessible
      accessibilityLabel={`${drunkLabel} ${goalLabel}`}
      testID="water-widget-preview"
      className="flex-row items-center gap-3 rounded-sheet p-4"
      style={{ backgroundColor: theme.colors.background.card }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="water-widget-preview-drop"
      >
        <Droplet size={28} color={theme.colors.status.water} strokeWidth={2} />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <View className="flex-row flex-wrap items-baseline gap-1">
          <Text
            className="text-[15px] font-bold tabular-nums text-text-primary"
            testID="water-widget-preview-drunk"
          >
            {drunkLabel}
          </Text>
          <Text className="text-[15px] text-text-secondary" testID="water-widget-preview-goal">
            {goalLabel}
          </Text>
        </View>
        <View
          className="h-[7px] w-full overflow-hidden rounded-full"
          style={{ backgroundColor: theme.colors.background.ink10 }}
          testID="water-widget-preview-progress"
        >
          <View
            className="h-full rounded-full"
            style={{
              width: `${progress}%`,
              backgroundColor: theme.colors.status.water,
            }}
          />
        </View>
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="water-widget-preview-plus"
        className="h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: theme.colors.text.primary }}
      >
        <Plus size={22} color={theme.colors.background.primary} strokeWidth={2} />
      </View>
    </View>
  );
}
