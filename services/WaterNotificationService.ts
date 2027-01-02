import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WaterService } from '@/database/services/WaterService';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import { planWaterReminders } from '@/utils/notificationPolicy';
import { summarizeWaterDay } from '@/utils/water/day';

let scheduleChain: Promise<void> = Promise.resolve();

async function scheduleWaterRemindersNow(options: { backOff?: boolean }): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const [enabled, notificationsEnabled] = await Promise.all([
    SettingsService.get(SETTINGS.waterRemindersEnabled),
    SettingsService.getNotifications(),
  ]);

  await cancelScheduledByType('water-reminder');

  if (!enabled || !notificationsEnabled || options.backOff) {
    return;
  }

  const now = new Date();
  const [
    prefs,
    automatic,
    workoutBonus,
    manualGoalMl,
    startHour,
    endHour,
    everyHours,
    weightKg,
    logs,
    workouts,
  ] = await Promise.all([
    loadNotificationPreferences(),
    SettingsService.get(SETTINGS.waterGoalAutomatic),
    SettingsService.get(SETTINGS.waterWorkoutBonus),
    SettingsService.get(SETTINGS.waterManualGoalMl),
    SettingsService.get(SETTINGS.waterReminderStartHour),
    SettingsService.get(SETTINGS.waterReminderEndHour),
    SettingsService.get(SETTINGS.waterReminderEveryHours),
    UserMetricService.getLatestWeightKg(),
    WaterService.getLogsForDay(now),
    WorkoutService.getWorkoutHistory({
      startDate: localDayStartMs(now),
      endDate: localDayClosedRangeMaxMs(now),
    }),
  ]);
  const { drunkMl, goal } = summarizeWaterDay({
    logs,
    weightKg,
    workouts,
    settings: { automatic, workoutBonus, manualGoalMl },
  });
  const dates = planWaterReminders({
    now,
    goalMl: goal?.totalMl ?? 0,
    drunkMl,
    startHour,
    endHour,
    everyHours,
    prefs,
  });

  await Promise.all(
    dates.map((date) =>
      Notifications.scheduleNotificationAsync({
        identifier: `water-reminder-${date.getTime()}`,
        content: {
          title: i18n.t('notifications.types.waterReminder.title'),
          body: i18n.t('notifications.types.waterReminder.body'),
          data: { type: 'water-reminder' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      })
    )
  );
}

export class WaterNotificationService {
  static scheduleWaterReminders(options: { backOff?: boolean } = {}): Promise<void> {
    const next = scheduleChain.then(
      () => scheduleWaterRemindersNow(options),
      () => scheduleWaterRemindersNow(options)
    );
    scheduleChain = next.catch(() => undefined);
    return next;
  }
}
