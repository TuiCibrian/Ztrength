import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { FASTING_TARGET_NOTIFICATION_TYPE } from '@/constants/notificationActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import { planFastingTargetNotification } from '@/utils/notificationPolicy';

let scheduleChain: Promise<void> = Promise.resolve();

async function scheduleFastingTargetNow(options: { backOff?: boolean }): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const [enabled, notificationsEnabled, active, prefs] = await Promise.all([
    SettingsService.get(SETTINGS.fastingNotifyAtTarget),
    SettingsService.getNotifications(),
    FastingService.getActive(),
    loadNotificationPreferences(),
  ]);

  await cancelScheduledByType(FASTING_TARGET_NOTIFICATION_TYPE);

  if (!enabled || !notificationsEnabled || options.backOff || !active) {
    return;
  }

  const date = planFastingTargetNotification({
    startedAt: active.startedAt,
    targetMinutes: active.targetMinutes,
    prefs,
    now: new Date(),
  });
  if (!date) {
    return;
  }

  await Notifications.scheduleNotificationAsync({
    identifier: `fasting-target-${active.id}`,
    content: {
      title: i18n.t('notifications.types.fastingTarget.title'),
      body: i18n.t('notifications.types.fastingTarget.body'),
      data: { type: FASTING_TARGET_NOTIFICATION_TYPE, fastId: active.id },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
}

async function cancelFastingTargetNow(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  await cancelScheduledByType(FASTING_TARGET_NOTIFICATION_TYPE);
}

export class FastingNotificationService {
  static scheduleTarget(options: { backOff?: boolean } = {}): Promise<void> {
    const next = scheduleChain.then(
      () => scheduleFastingTargetNow(options),
      () => scheduleFastingTargetNow(options)
    );
    scheduleChain = next.catch(() => undefined);
    return next;
  }

  static cancelTarget(): Promise<void> {
    const next = scheduleChain.then(cancelFastingTargetNow, cancelFastingTargetNow);
    scheduleChain = next.catch(() => undefined);
    return next;
  }
}
