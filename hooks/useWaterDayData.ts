import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import type WaterLog from '@/database/models/WaterLog';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import {
  type WaterContainerInfo,
  WaterContainerService,
} from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  formatLocalCalendarDayIso,
  localCalendarDayFromParam,
  localDayClosedRangeMaxMs,
  localDayStartMs,
} from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { summarizeWaterDay, type WaterDaySummary, type WaterGoalSettings } from '@/utils/water/day';
import { BUILT_IN_CONTAINER_IDS } from '@/utils/water/rules';

import { subscribeToWaterDataChanges } from './waterObservers';

export type WaterDayData = {
  dayKey: string;
  logs: WaterLog[];
  containers: WaterContainerInfo[];
  workouts: WorkoutLog[];
  summary: WaterDaySummary;
  weightKg: number | null;
  settings: WaterGoalSettings;
  glass: WaterContainerInfo | null;
};

export function useWaterDayData(date: Date, options: { active?: boolean } = {}) {
  const active = options.active !== false;
  const dayKey = formatLocalCalendarDayIso(date);
  const day = useMemo(() => localCalendarDayFromParam(dayKey), [dayKey]);
  const [data, setData] = useState<WaterDayData | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    if (!active) {
      return;
    }

    const request = ++requestRef.current;
    try {
      const [logs, containers, weightKg, workouts, automatic, workoutBonus, manualGoalMl] =
        await Promise.all([
          WaterService.getLogsForDay(day),
          WaterContainerService.list(),
          UserMetricService.getLatestWeightKg(),
          WorkoutService.getWorkoutHistory({
            startDate: localDayStartMs(day),
            endDate: localDayClosedRangeMaxMs(day),
          }),
          SettingsService.get(SETTINGS.waterGoalAutomatic),
          SettingsService.get(SETTINGS.waterWorkoutBonus),
          SettingsService.get(SETTINGS.waterManualGoalMl),
        ]);
      if (request !== requestRef.current) {
        return;
      }

      const settings: WaterGoalSettings = { automatic, workoutBonus, manualGoalMl };
      const summary = summarizeWaterDay({ logs, weightKg, workouts, settings });
      setData({
        dayKey,
        logs,
        containers,
        workouts,
        summary,
        weightKg,
        settings,
        glass: containers.find(({ id }) => id === BUILT_IN_CONTAINER_IDS.glass) ?? null,
      });
      setErrorKey(null);
    } catch (error) {
      handleError(error, 'useWaterDayData', { showSnackbar: false });
      if (request !== requestRef.current) {
        return;
      }

      setErrorKey(dayKey);
    }
  }, [active, day, dayKey]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useEffect(() => {
    if (!active) {
      return;
    }

    return subscribeToWaterDataChanges(() => {
      void reload();
    });
  }, [active, reload]);

  const current = data?.dayKey === dayKey ? data : null;
  const hasError = current === null && errorKey === dayKey;
  const isLoading = current === null && !hasError;

  return { data: current, isLoading, hasError, reload };
}
