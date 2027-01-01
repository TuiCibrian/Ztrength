import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { MuscleExerciseContribution } from '@/utils/trainingStats/muscles';

type MuscleBreakdownProps = {
  visible: boolean;
  title: string;
  subtitle: string;
  total: number;
  items: readonly MuscleExerciseContribution[];
  onClose: () => void;
};

export function MuscleBreakdown({
  visible,
  title,
  subtitle,
  total,
  items,
  onClose,
}: MuscleBreakdownProps) {
  const { t } = useTranslation();
  const { formatDecimal } = useFormatAppNumber();

  return (
    <BottomPopUp visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      <View className="gap-3 pb-6" testID="muscle-breakdown">
        <Text className="text-sm font-semibold text-text-secondary">
          {t('muscleSets.breakdown.total', {
            count: total,
            value: formatDecimal(total, 1),
          })}
        </Text>
        {items.length === 0 ? (
          <Text className="py-4 text-sm text-text-secondary">
            {t('muscleSets.breakdown.empty')}
          </Text>
        ) : (
          items.map((item) => (
            <View
              key={item.exerciseId}
              className="flex-row items-center justify-between gap-3 border-b border-border-light py-2"
            >
              <Text className="flex-1 text-sm font-medium text-text-primary">
                {item.exerciseName}
              </Text>
              <Text className="text-sm tabular-nums text-text-secondary">
                {t('muscleSets.breakdown.sets', {
                  count: item.sets,
                  value: formatDecimal(item.sets, 1),
                })}
              </Text>
            </View>
          ))
        )}
        <Text className="mt-1 text-xs leading-4 text-text-tertiary">
          {t('muscleSets.breakdown.note')}
        </Text>
      </View>
    </BottomPopUp>
  );
}
