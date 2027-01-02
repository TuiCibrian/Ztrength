import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import { summarizeWaterDay } from '@/utils/water/day';
import { BUILT_IN_CONTAINER_IDS } from '@/utils/water/rules';

import { defaultGlassMl } from './waterWidgetSnapshot';

export type WaterWidgetInputs = {
  drunkMl: number;
  goalMl: number;
  glassMl: number;
};

export async function loadWaterWidgetInputs(now: Date): Promise<WaterWidgetInputs> {
  const [logs, containers, weightKg, workouts, automatic, workoutBonus, manualGoalMl] =
    await Promise.all([
      WaterService.getLogsForDay(now),
      WaterContainerService.list(),
      UserMetricService.getLatestWeightKg(),
      WorkoutService.getWorkoutHistory({
        startDate: localDayStartMs(now),
        endDate: localDayClosedRangeMaxMs(now),
      }),
      SettingsService.get(SETTINGS.waterGoalAutomatic),
      SettingsService.get(SETTINGS.waterWorkoutBonus),
      SettingsService.get(SETTINGS.waterManualGoalMl),
    ]);

  const summary = summarizeWaterDay({
    logs,
    weightKg,
    workouts,
    settings: { automatic, workoutBonus, manualGoalMl },
  });
  const glass = containers.find(({ id }) => id === BUILT_IN_CONTAINER_IDS.glass);

  return {
    drunkMl: summary.drunkMl,
    goalMl: summary.goal?.totalMl ?? 0,
    glassMl: glass?.amountMl ?? defaultGlassMl(),
  };
}

export function subscribeToWaterChanges(listener: () => void): () => void {
  const subscription = database
    .withChangesForTables([
      'water_logs',
      'water_containers',
      'workout_logs',
      'user_metrics',
      'settings',
    ])
    .subscribe(listener);

  return () => subscription.unsubscribe();
}
