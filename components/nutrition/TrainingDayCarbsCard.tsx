import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { WeekdayPicker } from '@/components/theme/WeekdayPicker';
import { SETTINGS } from '@/constants/settingDefinitions';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { inBackground } from '@/utils/inBackground';
import {
  toggleTrainingCarbDay,
  type TrainingDayCarbPlan,
  type TrainingDayKind,
} from '@/utils/trainingDayCarbs';
import { widgetEvents } from '@/utils/widgetEvents';
import { getWeekdayLabels } from '@/utils/workout';

const DAY_KINDS = ['training', 'rest'] as const satisfies readonly TrainingDayKind[];

const DAY_KIND_KEYS = {
  training: 'goalsManagement.trainingDays.training',
  rest: 'goalsManagement.trainingDays.rest',
} as const satisfies Record<TrainingDayKind, string>;

type TrainingDayCarbsCardProps = {
  totalCalories: number;
  carbs: number;
};

export function TrainingDayCarbsCard({ totalCalories, carbs }: TrainingDayCarbsCardProps) {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatInteger } = useFormatAppNumber();
  const { value: days, isLoading } = useObservedSetting(
    SETTINGS.trainingCarbDays,
    'TrainingDayCarbsCard.days'
  );
  const hasDays = days.length > 0;
  const requestKey = hasDays ? `${totalCalories}|${carbs}|${days.join(',')}` : null;
  const { value: plan, isLoading: isPlanLoading } = useKeyedAsync<
    string,
    TrainingDayCarbPlan | null
  >(
    requestKey,
    () => NutritionTargetService.trainingDayPlan({ totalCalories, carbs }, days),
    null,
    { scope: 'TrainingDayCarbsCard.plan' }
  );

  const toggleDay = (day: number) => {
    if (isLoading) {
      return;
    }

    inBackground(
      SettingsService.set(SETTINGS.trainingCarbDays, toggleTrainingCarbDay(days, day)).then(() =>
        widgetEvents.emitNutritionWidgetUpdate()
      ),
      'TrainingDayCarbsCard.toggleDay'
    );
  };

  return (
    <GenericCard>
      <View className="gap-4 p-4">
        <View className="gap-1">
          <Text className="text-base font-semibold text-text-primary">
            {t('goalsManagement.trainingDays.title')}
          </Text>
          <Text className="text-sm text-text-secondary">
            {t('goalsManagement.trainingDays.description')}
          </Text>
        </View>
        <WeekdayPicker days={getWeekdayLabels()} selectedDays={days} onToggleDay={toggleDay} />
        {plan ? (
          <View className="gap-2">
            {DAY_KINDS.map((kind) => (
              <View key={kind} className="flex-row flex-wrap justify-between gap-x-3">
                <Text className="text-sm font-medium text-text-primary">
                  {t(DAY_KIND_KEYS[kind])}
                </Text>
                <Text className="text-sm tabular-nums text-text-secondary">
                  {t('goalsManagement.trainingDays.targets', {
                    calories: formatEnergyWithUnit(plan[kind].totalCalories),
                    carbs: formatInteger(Math.round(plan[kind].carbs)),
                  })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {hasDays && !plan && !isPlanLoading ? (
          <Text className="text-sm text-text-secondary">
            {t('goalsManagement.trainingDays.unchanged')}
          </Text>
        ) : null}
      </View>
    </GenericCard>
  );
}
