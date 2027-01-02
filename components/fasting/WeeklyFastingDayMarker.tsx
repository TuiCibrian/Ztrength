import { CalendarDays } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { SETTINGS } from '@/constants/settingDefinitions';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTheme } from '@/hooks/useTheme';
import {
  fastingPlanLabel,
  getFastingPlan,
  isWeeklyFastingDay,
  weeklyFastingDaysComplete,
} from '@/utils/fasting/plans';

type WeeklyFastingDayMarkerProps = {
  date: Date;
};

export function WeeklyFastingDayMarker({ date }: WeeklyFastingDayMarkerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { value: planId, isLoading: planLoading } = useObservedSetting(
    SETTINGS.fastingLastPlan,
    'WeeklyFastingDayMarker.plan'
  );
  const { value: weeklyDays, isLoading: daysLoading } = useObservedSetting(
    SETTINGS.fastingWeeklyDays,
    'WeeklyFastingDayMarker.days'
  );

  if (planLoading || daysLoading) {
    return null;
  }

  const plan = getFastingPlan(planId);
  if (
    !plan ||
    !weeklyFastingDaysComplete(plan.id, weeklyDays) ||
    !isWeeklyFastingDay(plan.id, weeklyDays, date)
  ) {
    return null;
  }

  return (
    <GenericCard variant="flat">
      <View className="flex-row items-center gap-3 p-4" testID="weekly-fasting-day-marker">
        <CalendarDays size={theme.iconSize.md} color={theme.colors.accent.primary} />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="text-base font-semibold text-text-primary">
            {t('food.fasting.weeklyMarker.title')}
          </Text>
          <Text className="text-sm text-text-secondary">
            {t('food.fasting.weeklyMarker.description', {
              plan: fastingPlanLabel(plan.id),
            })}
          </Text>
        </View>
      </View>
    </GenericCard>
  );
}
