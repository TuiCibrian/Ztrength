import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';

export const WEEKEND_CALORIES_ROUTE = '/app/nutrition/weekend-calories';

type WeekendCaloriesLinkCardProps = {
  onPress: () => void;
};

export function WeekendCaloriesLinkCard({ onPress }: WeekendCaloriesLinkCardProps) {
  const { t } = useTranslation();

  return (
    <GenericCard
      isPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('weekendCalories.title')}
    >
      <View className="flex-row items-center gap-3 px-4 py-3">
        <View className="min-w-0 flex-1">
          <Text className="text-base font-semibold text-text-primary">
            {t('weekendCalories.title')}
          </Text>
          <Text className="text-sm text-text-secondary">
            {t('weekendCalories.entryDescription')}
          </Text>
        </View>
        <Text className="shrink-0 text-lg text-text-tertiary">›</Text>
      </View>
    </GenericCard>
  );
}
