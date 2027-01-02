import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { NOTIFICATION_CHANNELS } from '@/constants/notificationActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { scheduleOnChannel } from '@/services/notificationScheduling';
import { NotificationService } from '@/services/NotificationService';
import { recipeTimerNotificationId } from '@/utils/recipeTimers';

export async function scheduleRecipeTimerNotification(input: {
  timerId: string;
  endAt: number;
  recipeName: string;
  stepNumber: number;
  mealId: string;
  step: number;
  servings: number;
}): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    const [notificationsEnabled, withSound] = await Promise.all([
      SettingsService.getNotifications(),
      SettingsService.get(SETTINGS.restAlertSound).then((sound) => sound === 'on'),
    ]);
    if (!notificationsEnabled) {
      return;
    }

    const granted = await NotificationService.requestPermissions();
    if (!granted) {
      return;
    }

    await scheduleOnChannel(
      {
        identifier: recipeTimerNotificationId(input.timerId),
        content: {
          title: i18n.t('notifications.types.recipeTimer.title'),
          body: i18n.t('notifications.types.recipeTimer.body', {
            meal: input.recipeName,
            step: input.stepNumber,
          }),
          data: {
            type: 'recipe-timer',
            timerId: input.timerId,
            mealId: input.mealId,
            step: input.step,
            servings: input.servings,
          },
          sound: withSound,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(input.endAt),
        },
      },
      withSound ? NOTIFICATION_CHANNELS.restTimer : NOTIFICATION_CHANNELS.restTimerQuiet
    );
  } catch {
    return;
  }
}

export async function cancelRecipeTimerNotification(timerId: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(recipeTimerNotificationId(timerId));
  } catch {
    return;
  }
}
