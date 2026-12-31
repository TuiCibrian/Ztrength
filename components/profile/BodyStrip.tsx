import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { StatStrip, type StatStripItem } from '@/components/StatStrip';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { calculateBMIWithStatus } from '@/utils/bmiHelper';

const EMPTY = '–';

export function BodyStrip({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { weightUnit, heightUnit } = useSettings();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const { metrics } = useUserMetrics();
  const weight = metrics?.weight;
  const height = metrics?.height;
  const bodyFat = metrics?.bodyFat;
  const bmi =
    weight !== undefined && height !== undefined
      ? calculateBMIWithStatus(weight, height, weightUnit, heightUnit).bmi
      : undefined;

  const item = (key: string, label: string, value: string, unit?: string): StatStripItem => ({
    key,
    label,
    value,
    unit: value === EMPTY ? undefined : unit,
    valueColor: theme.colors.text.primary,
    onPress,
    accessibilityLabel: `${label} ${value} ${value === EMPTY || !unit ? '' : unit}`.trim(),
  });

  return (
    <View className="px-4" testID="profile-body-strip">
      <StatStrip
        boxed
        items={[
          item(
            'weight',
            t('profile.stats.weight'),
            weight === undefined ? EMPTY : formatDecimal(weight, 1),
            weightUnit
          ),
          item(
            'height',
            t('profile.stats.height'),
            height === undefined ? EMPTY : formatInteger(Math.round(height)),
            heightUnit
          ),
          item('bmi', t('profile.stats.bmi'), bmi === undefined ? EMPTY : formatDecimal(bmi, 1)),
          item(
            'bodyFat',
            t('profileHome.bodyFat'),
            bodyFat === undefined ? EMPTY : formatDecimal(bodyFat, 1),
            '%'
          ),
        ]}
        palette={{
          background: theme.colors.background.card,
          border: theme.colors.border.light,
          label: theme.colors.text.secondary,
          unit: theme.colors.text.secondary,
        }}
      />
    </View>
  );
}
