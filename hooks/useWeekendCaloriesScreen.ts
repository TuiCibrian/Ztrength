import { useCallback, useMemo } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import type NutritionGoal from '@/database/models/NutritionGoal';
import {
  NutritionTargetService,
  type ResolvedNutritionTargets,
} from '@/database/services/NutritionTargetService';
import { useActivityTargetScreen } from '@/hooks/useActivityTargetScreen';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useObservedSetting } from '@/hooks/useObservedSetting';

export type UseWeekendCaloriesScreenResult = {
  goal: NutritionGoal | null;
  base: ResolvedNutritionTargets | null;
  minimumCalories: number;
  minimumDisabled: boolean;
  trainingDays: number[];
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
};

type FloorInput = {
  base: ResolvedNutritionTargets;
  minimumDisabled: boolean;
};

export function useWeekendCaloriesScreen(visible = true): UseWeekendCaloriesScreenResult {
  const activity = useActivityTargetScreen(new Date(), visible);
  const { value: minimumDisabled, isLoading: isMinimumDisabledLoading } = useObservedSetting(
    SETTINGS.disableMinimumCalories,
    'WeekendCaloriesScreen.minimumDisabled'
  );
  const { value: trainingDaysSetting, isLoading: isTrainingDaysLoading } = useObservedSetting(
    SETTINGS.trainingCarbDays,
    'WeekendCaloriesScreen.trainingDays'
  );
  const { value: activityTarget, isLoading: isActivityTargetLoading } = useObservedSetting(
    SETTINGS.activityTarget,
    'WeekendCaloriesScreen.activityTarget'
  );
  const trainingDays = useMemo(
    () => (!activityTarget && Array.isArray(trainingDaysSetting) ? trainingDaysSetting : []),
    [activityTarget, trainingDaysSetting]
  );
  const floorInput = useMemo<FloorInput | null>(
    () =>
      activity.base && !isMinimumDisabledLoading ? { base: activity.base, minimumDisabled } : null,
    [activity.base, isMinimumDisabledLoading, minimumDisabled]
  );
  const floor = useKeyedAsync<FloorInput, number>(
    floorInput,
    ({ base, minimumDisabled: disabled }) =>
      disabled ? Promise.resolve(0) : NutritionTargetService.resolveMinimumCalories(base),
    0,
    { scope: 'WeekendCaloriesScreen.floor' }
  );
  const { retry: retryActivity } = activity;
  const { reload: reloadFloor } = floor;
  const retry = useCallback(() => {
    retryActivity();
    void reloadFloor();
  }, [reloadFloor, retryActivity]);

  return useMemo(
    () => ({
      goal: activity.goal,
      base: activity.base,
      minimumCalories: floor.value,
      minimumDisabled,
      trainingDays,
      isLoading:
        activity.isLoading ||
        isMinimumDisabledLoading ||
        isTrainingDaysLoading ||
        isActivityTargetLoading ||
        (activity.base !== null && floor.isLoading),
      failed: activity.failed || floor.failed,
      retry,
    }),
    [
      activity.goal,
      activity.base,
      activity.isLoading,
      activity.failed,
      floor.value,
      floor.isLoading,
      floor.failed,
      minimumDisabled,
      isMinimumDisabledLoading,
      isTrainingDaysLoading,
      isActivityTargetLoading,
      trainingDays,
      retry,
    ]
  );
}
