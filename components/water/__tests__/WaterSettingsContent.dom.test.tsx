import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterSettingsContent } from '@/components/water/WaterSettingsContent';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockLoadWidgetInputs = jest.fn();
let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

jest.mock('lucide-react-native', () => ({
  Check: () => null,
  ChevronRight: () => null,
  Droplet: () => null,
  Plus: () => null,
  WifiOff: () => null,
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
const mockedTheme = jest.mocked(useTheme);

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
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
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: unknown }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => require('react').createElement('h1', null, title),
}));
jest.mock('@/components/theme/Switch', () => ({
  Switch: ({
    value,
    onValueChange,
    accessibilityLabel,
  }: {
    value: boolean;
    onValueChange: (value: boolean) => void;
    accessibilityLabel?: string;
  }) =>
    require('react').createElement('button', {
      type: 'button',
      role: 'switch',
      'aria-checked': value,
      'aria-label': accessibilityLabel,
      onClick: () => onValueChange(!value),
    }),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: () => null,
}));
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: () => null,
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ title }: { title: string }) =>
    require('react').createElement('div', null, title),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ visible, children }: { visible: boolean; children?: unknown }) =>
    visible ? require('react').createElement('div', null, children) : null,
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), set: jest.fn(), setNotifications: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatestWeightKg: jest.fn() },
}));
jest.mock('@/database/services/WaterContainerService', () => ({
  WaterContainerService: { list: jest.fn() },
}));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: { requestPermissions: jest.fn() },
}));
jest.mock('@/services/WaterNotificationService', () => ({
  WaterNotificationService: { scheduleWaterReminders: jest.fn() },
}));
jest.mock('@/widgets/waterWidgetData', () => ({
  loadWaterWidgetInputs: (...args: unknown[]) => mockLoadWidgetInputs(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({
  inBackground: (task: PromiseLike<unknown>) => Promise.resolve(task),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  mockedTheme.mockReturnValue(THEMES['kinetic-silver']);
  (SettingsService.get as jest.Mock).mockImplementation(async (definition: { type: string }) => {
    if (definition.type === SETTINGS.waterGoalAutomatic.type) {
      return true;
    }
    if (definition.type === SETTINGS.waterWorkoutBonus.type) {
      return true;
    }
    if (definition.type === SETTINGS.waterManualGoalMl.type) {
      return null;
    }
    if (definition.type === SETTINGS.waterRemindersEnabled.type) {
      return false;
    }
    if (definition.type === SETTINGS.waterReminderStartHour.type) {
      return 9;
    }
    if (definition.type === SETTINGS.waterReminderEndHour.type) {
      return 21;
    }
    if (definition.type === SETTINGS.waterReminderEveryHours.type) {
      return 2;
    }
    return null;
  });
  (UserMetricService.getLatestWeightKg as jest.Mock).mockResolvedValue(82.4);
  (WaterContainerService.list as jest.Mock).mockResolvedValue([]);
  mockLoadWidgetInputs.mockResolvedValue({ drunkMl: 1750, goalMl: 3000, glassMl: 250 });
});

it('shows the home screen widget section with today’s water after the reminders card', async () => {
  render(<WaterSettingsContent />);
  await screen.findByText('nutrition.water.settings.reminders');

  const heading = screen.getByText('nutrition.water.settings.widgetTitle');
  const reminders = screen.getByText('nutrition.water.settings.reminders');
  expect(reminders.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(screen.getByText('1.75 l')).toBeTruthy();
  expect(screen.getByText('nutrition.water.ofGoal:{"goal":"3 l"}')).toBeTruthy();
  const preview = screen.getByTestId('water-widget-preview');
  expect(preview.getAttribute('aria-label')).toBe('1.75 l nutrition.water.ofGoal:{"goal":"3 l"}');
});

it('shows today’s actual amount without guessing a goal when none is set', async () => {
  mockLoadWidgetInputs.mockResolvedValue({ drunkMl: 250, goalMl: 0, glassMl: 250 });

  render(<WaterSettingsContent />);
  await screen.findByText('nutrition.water.settings.reminders');

  expect(screen.getByText('250 ml')).toBeTruthy();
  expect(screen.getByText('nutrition.water.setGoal')).toBeTruthy();
  expect(screen.queryByText('1.75 l')).toBeNull();
});

it('updates the widget preview when a goal setting changes', async () => {
  mockLoadWidgetInputs
    .mockResolvedValueOnce({ drunkMl: 1750, goalMl: 3000, glassMl: 250 })
    .mockResolvedValueOnce({ drunkMl: 1750, goalMl: 2500, glassMl: 250 });

  render(<WaterSettingsContent />);
  await screen.findByText('nutrition.water.ofGoal:{"goal":"3 l"}');

  fireEvent.click(screen.getByRole('switch', { name: 'nutrition.water.settings.automaticGoal' }));

  await waitFor(() =>
    expect(screen.getByText('nutrition.water.ofGoal:{"goal":"2.5 l"}')).toBeTruthy()
  );
});
