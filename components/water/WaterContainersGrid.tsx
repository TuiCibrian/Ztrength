import { Droplet } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type { WaterContainerInfo } from '@/database/services/WaterContainerService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { formatWaterInUnits } from '@/utils/water/volume';

import { WaterContainerIcon } from './WaterDrawings';

const CELLS_PER_ROW = 4;

type WaterContainersGridProps = {
  containers: WaterContainerInfo[];
  onAddContainer: (container: WaterContainerInfo) => void;
  onOther: () => void;
  disabled?: boolean;
};

type GridCell = { key: string; node: ReactNode };

export function WaterContainersGrid({
  containers,
  onAddContainer,
  onOther,
  disabled = false,
}: WaterContainersGridProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();

  const cellClass =
    'min-h-[64px] flex-1 items-center justify-center gap-1 rounded-control border border-border-light bg-bg-tint px-1 py-2 active:opacity-80';

  const cells: GridCell[] = containers.map((container) => {
    const name = container.name || t(`nutrition.water.containerNames.${container.drawing}`);
    const amount = formatWaterInUnits(locale, container.amountMl, units);
    return {
      key: container.id,
      node: (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('nutrition.water.addAmount', { amount, name })}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onAddContainer(container)}
          className={cellClass}
          testID={`water-container-${container.id}`}
        >
          <WaterContainerIcon
            drawing={container.drawing}
            size={22}
            color={theme.colors.status.water}
          />
          <Text className="text-sm font-semibold text-text-primary" numberOfLines={1}>
            {amount}
          </Text>
          <Text className="text-xs text-text-secondary" numberOfLines={1}>
            {name}
          </Text>
        </Pressable>
      ),
    };
  });

  cells.push({
    key: 'other',
    node: (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('nutrition.water.otherAmount')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onOther}
        className={cellClass}
        testID="water-container-other"
      >
        <Droplet size={theme.iconSize.lg} color={theme.colors.status.water} />
        <Text className="text-sm font-semibold text-text-primary" numberOfLines={1}>
          {t('nutrition.water.otherLabel')}
        </Text>
        <Text className="text-xs text-text-secondary" numberOfLines={1}>
          {t('nutrition.water.otherHint')}
        </Text>
      </Pressable>
    ),
  });

  const rows: GridCell[][] = [];
  for (let index = 0; index < cells.length; index += CELLS_PER_ROW) {
    rows.push(cells.slice(index, index + CELLS_PER_ROW));
  }

  return (
    <View className="gap-2">
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} className="flex-row gap-2">
          {row.map((cell) => (
            <View key={cell.key} className="flex-1">
              {cell.node}
            </View>
          ))}
          {Array.from({ length: CELLS_PER_ROW - row.length }, (_, index) => (
            <View key={`empty-${index}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}
