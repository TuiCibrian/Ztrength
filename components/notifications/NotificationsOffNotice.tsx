import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { NotificationsSettingsModal } from '@/components/modals/NotificationsSettingsModal';
import { TextButton } from '@/components/theme/TextButton';
import type { NotificationDelivery } from '@/hooks/useNotificationDelivery';

type NotificationsOffNoticeProps = {
  delivery: NotificationDelivery;
  show?: boolean;
  testID?: string;
};

export function NotificationsOffNotice({
  delivery,
  show = true,
  testID,
}: NotificationsOffNoticeProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const noticeVisible = show && delivery.blocked;

  const activate = () => {
    if (!delivery.appEnabled) {
      setOpened(true);
      setSettingsVisible(true);
      return;
    }

    void delivery.requestPermission();
  };

  return (
    <>
      {noticeVisible ? (
        <View className="flex-row items-center justify-between gap-3" testID={testID}>
          <Text className="min-w-0 flex-1 text-sm text-text-secondary">
            {t('food.notifications.off')}
          </Text>
          <TextButton
            label={t('food.notifications.turnOn')}
            onPress={activate}
            testID={testID ? `${testID}-enable` : undefined}
          />
        </View>
      ) : null}
      {opened ? (
        <NotificationsSettingsModal
          visible={settingsVisible}
          onClose={() => {
            setSettingsVisible(false);
            void delivery.refresh();
          }}
        />
      ) : null}
    </>
  );
}
