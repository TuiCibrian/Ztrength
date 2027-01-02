import { fireEvent, render, screen } from '@testing-library/react';

import { NotificationsOffNotice } from '@/components/notifications/NotificationsOffNotice';
import type { NotificationDelivery } from '@/hooks/useNotificationDelivery';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    testID?: string;
  }) =>
    require('react').createElement(
      'button',
      { type: 'button', onClick: onPress, 'data-testid': testID },
      label
    ),
}));

jest.mock('@/components/modals/NotificationsSettingsModal', () => ({
  NotificationsSettingsModal: ({ visible, onClose }: { visible: boolean; onClose: () => void }) =>
    visible
      ? require('react').createElement(
          'div',
          { 'data-testid': 'notifications-settings-modal' },
          require('react').createElement('button', { type: 'button', onClick: onClose }, 'close')
        )
      : null,
}));

function delivery(overrides: Partial<NotificationDelivery> = {}): NotificationDelivery {
  return {
    appEnabled: true,
    permission: 'granted',
    blocked: false,
    refresh: jest.fn(async () => {}),
    requestPermission: jest.fn(async () => true),
    ...overrides,
  };
}

describe('NotificationsOffNotice', () => {
  beforeEach(() => jest.clearAllMocks());

  it('draws nothing while notifications work', () => {
    render(<NotificationsOffNotice delivery={delivery()} testID="notice" />);
    expect(screen.queryByTestId('notice')).toBeNull();
  });

  it('draws nothing when hidden even if notices are off', () => {
    render(
      <NotificationsOffNotice
        delivery={delivery({ blocked: true, appEnabled: false })}
        show={false}
        testID="notice"
      />
    );
    expect(screen.queryByTestId('notice')).toBeNull();
  });

  it('opens the app notification settings when the app switch is off', () => {
    const value = delivery({ blocked: true, appEnabled: false });
    render(<NotificationsOffNotice delivery={value} testID="notice" />);

    expect(screen.getByText('food.notifications.off')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(screen.getByTestId('notifications-settings-modal')).toBeTruthy();
    expect(value.requestPermission).not.toHaveBeenCalled();
  });

  it('asks for the system permission when only the permission is missing', () => {
    const value = delivery({ blocked: true, permission: 'undetermined' });
    render(<NotificationsOffNotice delivery={value} testID="notice" />);

    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(value.requestPermission).toHaveBeenCalledTimes(1);
  });

  it('asks for the system permission again when it was denied', () => {
    const value = delivery({ blocked: true, permission: 'denied' });
    render(<NotificationsOffNotice delivery={value} testID="notice" />);

    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(value.requestPermission).toHaveBeenCalledTimes(1);
  });

  it('refreshes delivery when the notification settings modal closes', () => {
    const value = delivery({ blocked: true, appEnabled: false });
    render(<NotificationsOffNotice delivery={value} testID="notice" />);

    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    fireEvent.click(screen.getByRole('button', { name: 'close' }));
    expect(value.refresh).toHaveBeenCalledTimes(1);
  });
});
