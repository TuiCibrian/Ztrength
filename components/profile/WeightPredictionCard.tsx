import { BrainCircuit } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Sticker } from '@/components/skin/Sticker';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWeightPrediction } from '@/hooks/useWeightPrediction';
import { kgToDisplay } from '@/utils/unitConversion';

export function WeightPredictionCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units, weightUnit, showWeightPrediction } = useSettings();
  const { formatDecimal } = useFormatAppNumber();
  const weightPrediction = useWeightPrediction();

  if (
    !showWeightPrediction ||
    !weightPrediction.shouldShow ||
    weightPrediction.predictedWeightKg === null
  ) {
    return null;
  }

  return (
    <View className="px-4">
      <GenericCard variant="raised">
        <View className="flex-row items-center gap-3 p-4">
          <Sticker
            size={40}
            tone="lilac"
            tilt={-4}
            flatClassName="h-10 w-10 items-center justify-center rounded-full"
            flatStyle={{ backgroundColor: theme.colors.status.brandBright10 }}
            flatInk={theme.colors.status.info}
          >
            {(ink) => <BrainCircuit size={theme.iconSize.md} color={ink} />}
          </Sticker>
          <View className="min-w-0 flex-1">
            <Text className="text-sm text-text-secondary">
              {t('profile.weightPrediction.title')}
            </Text>
            <View className="flex-row items-baseline gap-1">
              <Text className="text-lg font-semibold tabular-nums text-text-primary">
                {formatDecimal(kgToDisplay(weightPrediction.predictedWeightKg, units), 1)}
              </Text>
              <Text className="text-base text-text-secondary">{weightUnit}</Text>
            </View>
            <Text className="mt-0.5 text-xs text-text-secondary">
              {t('profile.weightPrediction.subtitle')}
            </Text>
          </View>
        </View>
      </GenericCard>
    </View>
  );
}
