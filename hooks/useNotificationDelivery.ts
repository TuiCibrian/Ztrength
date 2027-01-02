import type * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';

export type NotificationPermission = Notifications.PermissionStatus | 'unsupported' | null;

export type NotificationDelivery = {
  appEnabled: boolean;
  permission: NotificationPermission;
  blocked: boolean;
  refresh: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
};

export function useNotificationDelivery(): NotificationDelivery {
  const { notifications } = useSettings();
  const [appEnabled, setAppEnabled] = useState(notifications);
  const [permission, setPermission] = useState<NotificationPermission>(
    Platform.OS === 'web' ? 'unsupported' : null
  );

  const refresh = useCallback(() => {
    if (Platform.OS === 'web') {
      return Promise.resolve();
    }

    return Promise.all([
      NotificationService.getDeliveryStatus(),
      SettingsService.getNotifications(),
    ])
      .then(([status, enabled]) => {
        setPermission(status.permission);
        setAppEnabled(enabled);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, notifications]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'web') {
      return false;
    }

    let granted = false;
    try {
      granted = await NotificationService.requestPermissions();
    } catch {
      granted = false;
    }

    await refresh();
    if (granted) {
      void refreshAllNotifications().catch(() => undefined);
    }

    return granted;
  }, [refresh]);

  const blocked =
    Platform.OS !== 'web' && (!appEnabled || (permission !== null && permission !== 'granted'));

  return {
    appEnabled,
    permission,
    blocked,
    refresh,
    requestPermission,
  };
}
