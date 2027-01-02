import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FastingPlansContent } from '@/components/fasting/FastingPlansContent';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { showSnackbar } from '@/utils/snackbarService';

let mockSettingValues: Record<string, unknown> = {};
let mockNutritionLocked = false;
let mockUserState: { user: unknown; isLoading: boolean } = {
  user: { dateOfBirth: new Date(1990, 0, 1).getTime() },
  isLoading: false,
};

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

jest.mock('lucide-react-native', () => ({
  Check: ({ color }: { color?: string }) =>
    require('react').createElement('span', {
      'data-testid': 'check-icon',
      'data-color': color,
    }),
  Moon: () => null,
  Plus: ({ color }: { color?: string }) =>
    require('react').createElement('span', {
      'data-testid': 'plus-icon',
      'data-color': color,
    }),
  Trash2: () => null,
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#000' },
      background: { tint: '#eee' },
      border: { light: '#ccc' },
      status: { error: '#f00', green: '#00bbaa' },
      text: { primary: '#000', secondary: '#555', onAccent: '#fff' },
    },
    borderWidth: { thin: 1 },
    iconSize: { sm: 16, md: 20, lg: 24 },
  }),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => mockNutritionLocked, pending: false }),
}));

jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockSettingValues[setting.type],
    isLoading: false,
  }),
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
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => require('react').createElement('h1', null, title),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: unknown }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ title }: { title: string }) =>
    require('react').createElement('div', null, title),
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
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    title,
    subtitle,
    onPress,
    testID,
    trailing,
  }: {
    title: string;
    subtitle?: string;
    onPress?: () => void;
    testID?: string;
    trailing?: unknown;
  }) =>
    require('react').createElement(
      'button',
      { 'data-testid': testID, onClick: onPress },
      title,
      subtitle ? require('react').createElement('span', null, subtitle) : null,
      trailing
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
    listHistory: jest.fn(),
    delete: jest.fn(async () => {}),
    restore: jest.fn(async () => ({})),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}) },
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockFasting = FastingService as jest.Mocked<typeof FastingService>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;

const NOW = new Date(2027, 0, 8, 18, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

const FINISHED = {
  id: 'fast-1',
  planId: '16_8',
  targetMinutes: 960,
  startedAt: NOW - 16 * HOUR,
  endedAt: NOW,
  timezone: '+00:00',
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(NOW);
  mockNutritionLocked = false;
  mockSettingValues = {
    [SETTINGS.fastingLastPlan.type]: '16_8',
    [SETTINGS.fastingWeeklyDays.type]: [],
  };
  mockUserState = {
    user: { dateOfBirth: new Date(1990, 0, 1).getTime() },
    isLoading: false,
  };
  mockFasting.listHistory.mockResolvedValue([FINISHED] as never);
  mockSettings.set.mockImplementation(async () => {});
});

afterEach(() => {
  jest.useRealTimers();
});

describe('FastingPlansContent', () => {
  it('lists the offered plans, selects one and always shows the notice', async () => {
    render(<FastingPlansContent />);
    await screen.findByTestId('fasting-plan-16_8');

    expect(screen.getByText('food.fasting.plans.daily')).toBeTruthy();
    expect(screen.getByText('food.fasting.plans.weekly')).toBeTruthy();
    expect(screen.getByTestId('fasting-plan-12_12').textContent).toContain('12/12');
    expect(screen.getByTestId('fasting-plan-16_8').textContent).toContain(
      'food.fasting.plans.current'
    );
    expect(screen.getByTestId('fasting-plan-20_4')).toBeTruthy();
    expect(screen.getByTestId('fasting-plan-5_2')).toBeTruthy();
    expect(screen.getByTestId('fasting-notice').textContent).toBe('food.fasting.plans.notice');

    fireEvent.click(screen.getByTestId('fasting-plan-12_12'));
    await waitFor(() =>
      expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingLastPlan, '12_12')
    );
  });

  it('separates plan rows with hairlines and marks the chosen plan with the green tick', async () => {
    render(<FastingPlansContent />);
    await screen.findByTestId('fasting-plan-16_8');

    expect(screen.getByTestId('fasting-plan-row-12_12').style.borderBottomWidth).toBe('1px');
    expect(screen.getByTestId('fasting-plan-row-6_1').style.borderBottomWidth).toBe('');
    const selectedAction = screen.getByTestId('fasting-plan-action-16_8');
    const unselectedAction = screen.getByTestId('fasting-plan-action-12_12');
    expect(selectedAction.style.backgroundColor).toBe('rgb(0, 187, 170)');
    expect(unselectedAction.style.backgroundColor).toBe('rgb(238, 238, 238)');
    expect(screen.getByTestId('check-icon').getAttribute('data-color')).toBe('#fff');
  });

  it('closes the edit modal while the nutrition area is locked and does not reopen it', async () => {
    const { rerender } = render(<FastingPlansContent />);
    await screen.findByTestId('fasting-plan-16_8');
    fireEvent.click(screen.getByTestId('fasting-history-fast-1'));
    expect(screen.getByTestId('fasting-time-edit-modal')).toBeTruthy();

    mockNutritionLocked = true;
    rerender(<FastingPlansContent />);
    expect(screen.queryByTestId('fasting-time-edit-modal')).toBeNull();

    mockNutritionLocked = false;
    rerender(<FastingPlansContent />);
    expect(screen.queryByTestId('fasting-time-edit-modal')).toBeNull();
  });

  it('shows streak and average, edits a row, and deletes with undo', async () => {
    render(<FastingPlansContent />);
    await screen.findByTestId('fasting-plan-16_8');

    expect(screen.getByTestId('fasting-streak-value').textContent).toBe(
      'food.fasting.plans.streakDays:{"count":1}'
    );
    expect(screen.getByTestId('fasting-average-value').textContent).toBe(
      'food.fasting.duration.hoursOnly:{"hours":"16"}'
    );

    fireEvent.click(screen.getByTestId('fasting-history-fast-1'));
    expect(screen.getByTestId('fasting-time-edit-modal').textContent).toBe('range:fast-1');

    fireEvent.click(screen.getByTestId('fasting-delete-fast-1'));
    await waitFor(() => expect(mockFasting.delete).toHaveBeenCalledWith('fast-1'));
    expect(showSnackbar).toHaveBeenCalledWith(
      'success',
      'food.fasting.history.deleted',
      expect.objectContaining({ action: 'snackbar.undo' })
    );

    const snackbarOptions = (showSnackbar as jest.Mock).mock.calls[0][2];
    await snackbarOptions.onAction();
    expect(mockFasting.restore).toHaveBeenCalledWith('fast-1');
  });

  it('hides warning plans from someone under 18 and shows dashes when there is no history', async () => {
    mockSettingValues[SETTINGS.fastingLastPlan.type] = '20_4';
    mockUserState = {
      user: { dateOfBirth: new Date(2012, 0, 1).getTime() },
      isLoading: false,
    };
    mockFasting.listHistory.mockResolvedValue([]);

    render(<FastingPlansContent />);
    await screen.findByTestId('fasting-plan-16_8');

    expect(screen.queryByTestId('fasting-plan-20_4')).toBeNull();
    expect(screen.queryByTestId('fasting-plan-23_1')).toBeNull();
    expect(screen.queryByTestId('fasting-plan-5_2')).toBeNull();
    expect(screen.queryByTestId('fasting-plan-6_1')).toBeNull();
    expect(screen.getByTestId('fasting-plan-16_8').textContent).toContain(
      'food.fasting.plans.current'
    );
    expect(screen.getByTestId('fasting-streak-value').textContent).toBe('—');
    expect(screen.getByTestId('fasting-average-value').textContent).toBe('—');
    expect(screen.getByText('food.fasting.plans.historyEmpty')).toBeTruthy();
  });

  it('keeps the notice when listing history fails', async () => {
    mockFasting.listHistory.mockRejectedValue(new Error('broken'));
    render(<FastingPlansContent />);

    await screen.findByText('food.fasting.errors.generic');
    expect(screen.getByTestId('fasting-notice').textContent).toBe('food.fasting.plans.notice');
  });
});
