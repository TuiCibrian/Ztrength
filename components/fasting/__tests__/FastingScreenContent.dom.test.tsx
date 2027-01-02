import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FastingScreenContent } from '@/components/fasting/FastingScreenContent';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { FastingNotificationService } from '@/services/FastingNotificationService';
import { FastingError } from '@/utils/fasting/errors';

const mockPush = jest.fn();
const mockRequestPermission = jest.fn(async () => true);
const mockRefreshDelivery = jest.fn(async () => {});
const mockDelivery = {
  appEnabled: true,
  permission: 'granted' as 'granted' | 'denied' | 'undetermined' | 'unsupported' | null,
  blocked: false,
  refresh: mockRefreshDelivery,
  requestPermission: mockRequestPermission,
};
let mockSettingValues: Record<string, unknown> = {};
let mockActiveState: {
  fast: unknown;
  isLoading: boolean;
  hasError: boolean;
  reload: jest.Mock;
} = { fast: null, isLoading: false, hasError: false, reload: jest.fn() };
let mockUserState: { user: unknown; isLoading: boolean } = {
  user: { dateOfBirth: new Date(1990, 0, 1).getTime() },
  isLoading: false,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

jest.mock('lucide-react-native', () => ({
  Moon: () => null,
  Settings: () => null,
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#000' },
      background: { tint: '#eee' },
      status: { error: '#f00', warning: '#f80', warning10: '#fee' },
      text: { primary: '#000' },
    },
    iconSize: { sm: 16, md: 20, lg: 24 },
  }),
}));

jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockSettingValues[setting.type],
    isLoading: false,
  }),
}));

jest.mock('@/hooks/useActiveFast', () => ({
  useActiveFast: () => mockActiveState,
}));

jest.mock('@/hooks/useNotificationDelivery', () => ({
  useNotificationDelivery: () => mockDelivery,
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

jest.mock('@/hooks/useUser', () => ({
  useUser: () => mockUserState,
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children?: unknown }) =>
    require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: unknown }) =>
    require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: unknown }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: unknown }) =>
    require('react').createElement('header', null, title, actions),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children, onPress }: { children?: unknown; onPress?: () => void }) =>
    require('react').createElement('div', { onClick: onPress }, children),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) =>
    require('react').createElement(
      'button',
      { 'data-testid': testID, disabled, onClick: onPress },
      label
    ),
}));
jest.mock('@/components/theme/Switch', () => ({
  Switch: ({
    value,
    onValueChange,
    accessibilityLabel,
    disabled,
    testID,
  }: {
    value: boolean;
    onValueChange: (value: boolean) => void;
    accessibilityLabel: string;
    disabled?: boolean;
    testID?: string;
  }) =>
    require('react').createElement('button', {
      role: 'switch',
      'aria-checked': value,
      'aria-label': accessibilityLabel,
      'data-testid': testID,
      disabled,
      onClick: () => onValueChange(!value),
    }),
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
    testID,
  }: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    testID?: string;
  }) =>
    require('react').createElement(
      'button',
      {
        role: 'checkbox',
        'aria-checked': selected,
        'data-testid': testID,
        onClick: onPress,
      },
      label
    ),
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
    require('react').createElement('button', { 'data-testid': testID, onClick: onPress }, label),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    testID?: string;
  }) =>
    require('react').createElement('button', {
      'aria-label': accessibilityLabel,
      'data-testid': testID,
      onClick: onPress,
    }),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ title }: { title: string }) =>
    require('react').createElement('div', null, title),
}));
jest.mock('@/components/theme/WeekdayPicker', () => ({
  WeekdayPicker: ({ days, onToggleDay }: { days: string[]; onToggleDay: (day: number) => void }) =>
    require('react').createElement(
      'div',
      null,
      days.map((day, index) =>
        require('react').createElement(
          'button',
          {
            key: `${day}-${index}`,
            'aria-label': `day-${index}`,
            onClick: () => onToggleDay(index),
          },
          day
        )
      )
    ),
}));
jest.mock('@/components/fasting/FastingRing', () => ({
  FastingRing: ({
    elapsedLabel,
    caption,
    reached,
  }: {
    elapsedLabel: string;
    caption: string;
    reached: boolean;
  }) =>
    require('react').createElement(
      'div',
      { 'data-testid': 'fasting-ring' },
      `${elapsedLabel}|${caption}|${reached ? 'reached' : 'counting'}`
    ),
}));
jest.mock('@/components/fasting/FastingTimeEditModal', () => ({
  FastingTimeEditModal: ({ mode, fastId }: { mode: string; fastId: string }) =>
    require('react').createElement(
      'div',
      { 'data-testid': 'fasting-time-edit-modal' },
      `${mode}:${fastId}`
    ),
}));

jest.mock('@/database/services/FastingService', () => ({
  FastingService: {
    start: jest.fn(),
    finishActive: jest.fn(),
    updateStart: jest.fn(),
    updateFinishedRange: jest.fn(),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}), setNotifications: jest.fn(async () => {}) },
}));
jest.mock('@/services/FastingNotificationService', () => ({
  FastingNotificationService: {
    scheduleTarget: jest.fn(async () => {}),
    cancelTarget: jest.fn(async () => {}),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockFasting = FastingService as jest.Mocked<typeof FastingService>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;
const mockNotifications = FastingNotificationService as jest.Mocked<
  typeof FastingNotificationService
>;

const NOW = new Date(2027, 0, 2, 10, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

function activeFast(overrides: Record<string, unknown> = {}) {
  return {
    id: 'fast-1',
    planId: '16_8',
    targetMinutes: 960,
    startedAt: NOW - 17 * HOUR,
    endedAt: undefined,
    timezone: '+00:00',
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(NOW);
  mockSettingValues = {
    [SETTINGS.fastingLastPlan.type]: '16_8',
    [SETTINGS.fastingWeeklyDays.type]: [],
    [SETTINGS.fastingNotifyAtTarget.type]: false,
  };
  mockActiveState = { fast: null, isLoading: false, hasError: false, reload: jest.fn() };
  mockUserState = {
    user: { dateOfBirth: new Date(1990, 0, 1).getTime() },
    isLoading: false,
  };
  mockFasting.start.mockResolvedValue({} as never);
  mockFasting.finishActive.mockResolvedValue({} as never);
  mockDelivery.appEnabled = true;
  mockDelivery.permission = 'granted';
  mockDelivery.blocked = false;
  mockRequestPermission.mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('FastingScreenContent', () => {
  it('shows the saved plan and starts it with one tap', async () => {
    render(<FastingScreenContent />);

    expect(screen.getByText('food.fasting.start.planLabel:{"plan":"16/8"}')).toBeTruthy();
    fireEvent.click(screen.getByTestId('fasting-start'));

    await waitFor(() => expect(mockFasting.start).toHaveBeenCalledWith({ planId: '16_8' }));
    expect(mockNotifications.scheduleTarget).toHaveBeenCalled();
    expect(mockActiveState.reload).toHaveBeenCalled();
  });

  it('shows the running fast, keeps counting past the target and ends it', async () => {
    mockActiveState.fast = activeFast();
    render(<FastingScreenContent />);

    expect(screen.getByTestId('fasting-ring').textContent).toBe(
      '17:00|food.fasting.active.targetReached|reached'
    );
    expect(screen.getByText('food.fasting.active.started')).toBeTruthy();
    expect(screen.getByText('food.fasting.active.ends')).toBeTruthy();

    fireEvent.click(screen.getByTestId('fasting-end'));
    await waitFor(() => expect(mockFasting.finishActive).toHaveBeenCalledWith(NOW));
    expect(mockNotifications.cancelTarget).toHaveBeenCalled();
  });

  it('opens the start time editor for the running fast', () => {
    mockActiveState.fast = activeFast();
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByTestId('fasting-change-start'));
    expect(screen.getByTestId('fasting-time-edit-modal').textContent).toBe('start:fast-1');
  });

  it('turns the target notification on only after permission and replans it', async () => {
    mockActiveState.fast = activeFast();
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByTestId('fasting-notify-switch'));
    await waitFor(() => expect(mockRequestPermission).toHaveBeenCalledTimes(1));
    expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingNotifyAtTarget, true);
    expect(mockSettings.setNotifications).not.toHaveBeenCalled();
    expect(mockNotifications.scheduleTarget).toHaveBeenCalled();
  });

  it('does not turn the notification on when permission is denied', async () => {
    mockActiveState.fast = activeFast();
    mockRequestPermission.mockResolvedValue(false);
    mockDelivery.blocked = true;
    mockDelivery.permission = 'denied';
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByTestId('fasting-notify-switch'));
    await waitFor(() => expect(mockRequestPermission).toHaveBeenCalledTimes(1));
    expect(mockSettings.set).not.toHaveBeenCalled();
    expect(mockNotifications.scheduleTarget).not.toHaveBeenCalled();
  });

  it('turns the notification off without asking for permission and cancels it', async () => {
    mockActiveState.fast = activeFast();
    mockSettingValues[SETTINGS.fastingNotifyAtTarget.type] = true;
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByTestId('fasting-notify-switch'));
    await waitFor(() =>
      expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingNotifyAtTarget, false)
    );
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockNotifications.cancelTarget).toHaveBeenCalled();
  });

  it('uses the notices-off line under the switch and does not look on with notifications off', () => {
    mockActiveState.fast = activeFast();
    mockSettingValues[SETTINGS.fastingNotifyAtTarget.type] = true;
    mockDelivery.appEnabled = false;
    mockDelivery.blocked = true;
    render(<FastingScreenContent />);

    expect(screen.getByTestId('fasting-notify-notices-off')).toBeTruthy();
    expect(screen.getByText('food.notifications.off')).toBeTruthy();
    expect(screen.getByTestId('fasting-notify-switch').getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(screen.getByTestId('notifications-settings-modal')).toBeTruthy();
    expect(mockSettings.set).not.toHaveBeenCalled();
    expect(mockNotifications.scheduleTarget).not.toHaveBeenCalled();
  });

  it('asks for the system permission from Activar when only permission is missing', () => {
    mockActiveState.fast = activeFast();
    mockDelivery.blocked = true;
    mockDelivery.permission = 'undetermined';
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notifications-settings-modal')).toBeNull();
  });

  it('requires I understand before starting a warning plan', async () => {
    mockSettingValues[SETTINGS.fastingLastPlan.type] = '20_4';
    render(<FastingScreenContent />);

    expect(screen.getByText('food.fasting.warning.title')).toBeTruthy();
    const start = screen.getByTestId('fasting-start') as HTMLButtonElement;
    expect(start.disabled).toBe(true);

    fireEvent.click(screen.getByTestId('fasting-warning-accept'));
    expect(start.disabled).toBe(false);
    fireEvent.click(start);
    await waitFor(() => expect(mockFasting.start).toHaveBeenCalledWith({ planId: '20_4' }));
  });

  it('asks for the weekly days and toggles them', async () => {
    mockSettingValues[SETTINGS.fastingLastPlan.type] = '5_2';
    const { rerender } = render(<FastingScreenContent />);

    expect(screen.getByTestId('fasting-weekly-days-hint').textContent).toBe(
      'food.fasting.start.weeklyDaysHint:{"count":2}'
    );
    const start = screen.getByTestId('fasting-start') as HTMLButtonElement;
    expect(start.disabled).toBe(true);

    fireEvent.click(screen.getByTestId('fasting-warning-accept'));
    expect((screen.getByTestId('fasting-start') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('day-0'));
    expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingWeeklyDays, [0]);

    mockSettingValues[SETTINGS.fastingWeeklyDays.type] = [0, 3];
    rerender(<FastingScreenContent />);
    const ready = screen.getByTestId('fasting-start') as HTMLButtonElement;
    expect(ready.disabled).toBe(false);
    fireEvent.click(ready);
    await waitFor(() => expect(mockFasting.start).toHaveBeenCalledWith({ planId: '5_2' }));
  });

  it('falls back to the standard plan for someone under 18', () => {
    mockSettingValues[SETTINGS.fastingLastPlan.type] = '20_4';
    mockUserState = {
      user: { dateOfBirth: new Date(2012, 0, 1).getTime() },
      isLoading: false,
    };
    render(<FastingScreenContent />);

    expect(screen.getByText('food.fasting.start.planLabel:{"plan":"16/8"}')).toBeTruthy();
    expect(screen.queryByText('food.fasting.warning.title')).toBeNull();
    expect((screen.getByTestId('fasting-start') as HTMLButtonElement).disabled).toBe(false);
  });

  it('tells why a start or finish time was refused', async () => {
    mockFasting.start.mockRejectedValue(
      new FastingError('OVERLAP', 'This fast overlaps another fast')
    );
    render(<FastingScreenContent />);

    fireEvent.click(screen.getByTestId('fasting-start'));
    await waitFor(() =>
      expect(screen.getByTestId('fasting-action-error').textContent).toBe(
        'food.fasting.errors.overlap'
      )
    );
  });
});
