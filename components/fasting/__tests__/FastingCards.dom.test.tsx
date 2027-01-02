import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FastingFoodPromptHost } from '@/components/fasting/FastingFoodPromptHost';
import { OpenFastCard } from '@/components/fasting/OpenFastCard';
import { WeeklyFastingDayMarker } from '@/components/fasting/WeeklyFastingDayMarker';
import { FASTING_ROUTE } from '@/constants/fastingRoutes';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FastingService } from '@/database/services/FastingService';
import { SettingsService } from '@/database/services/SettingsService';
import { FastingNotificationService } from '@/services/FastingNotificationService';

const mockPush = jest.fn();
let mockActiveState: { fast: unknown } = { fast: null };
let mockSettingValues: Record<string, unknown> = {};
let mockFoodLoggedListener: ((event: { logDate: number }) => void) | null = null;
let mockNutritionLocked = false;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('lucide-react-native', () => ({
  CalendarDays: () => null,
  ChevronRight: () => null,
  Moon: () => null,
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
      text: { tertiary: '#777' },
      border: { light: '#ccc' },
    },
    iconSize: { sm: 16, md: 20, lg: 24 },
    borderRadius: { card: 16 },
  }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => mockNutritionLocked, pending: false }),
}));

jest.mock('@/hooks/useActiveFast', () => ({
  useActiveFast: () => ({
    fast: mockActiveState.fast,
    isLoading: false,
    hasError: false,
    reload: jest.fn(),
  }),
}));

jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockSettingValues[setting.type],
    isLoading: false,
  }),
}));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children?: unknown;
    onPress?: () => void;
    accessibilityLabel?: string;
  }) =>
    require('react').createElement(
      'div',
      { role: 'button', 'aria-label': accessibilityLabel, onClick: onPress },
      children
    ),
}));

jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    message,
    onConfirm,
    onClose,
    confirmLabel,
    cancelLabel,
  }: {
    visible: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    onClose: () => void;
    confirmLabel: string;
    cancelLabel: string;
  }) =>
    visible
      ? require('react').createElement(
          'div',
          { 'data-testid': 'confirmation-modal' },
          require('react').createElement('p', null, title),
          require('react').createElement('p', null, message),
          require('react').createElement(
            'button',
            {
              onClick: async () => {
                await onConfirm();
                onClose();
              },
            },
            confirmLabel
          ),
          require('react').createElement('button', { onClick: onClose }, cancelLabel)
        )
      : null,
}));

jest.mock('@/utils/fasting/foodPrompt', () => ({
  ...jest.requireActual('@/utils/fasting/foodPrompt'),
  subscribeFoodLogged: (listener: (event: { logDate: number }) => void) => {
    mockFoodLoggedListener = listener;
    return () => {
      if (mockFoodLoggedListener === listener) {
        mockFoodLoggedListener = null;
      }
    };
  },
}));

jest.mock('@/database/services/FastingService', () => ({
  FastingService: {
    getActive: jest.fn(),
    finishActive: jest.fn(async () => ({})),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), set: jest.fn(async () => {}) },
}));
jest.mock('@/services/FastingNotificationService', () => ({
  FastingNotificationService: { cancelTarget: jest.fn(async () => {}) },
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const mockFasting = FastingService as jest.Mocked<typeof FastingService>;
const mockSettings = SettingsService as jest.Mocked<typeof SettingsService>;
const mockNotifications = FastingNotificationService as jest.Mocked<
  typeof FastingNotificationService
>;

const NOW = new Date(2027, 0, 8, 12, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(NOW);
  mockActiveState = { fast: null };
  mockSettingValues = {};
  mockFoodLoggedListener = null;
  mockNutritionLocked = false;
  mockSettings.get.mockResolvedValue('');
  mockSettings.set.mockImplementation(async () => {});
  mockFasting.finishActive.mockResolvedValue({} as never);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('OpenFastCard', () => {
  it('shows a one-line live card only while a fast is open and opens the fasting screen', () => {
    const { rerender } = render(<OpenFastCard />);
    expect(screen.queryByText('food.fasting.openFastCard.title')).toBeNull();

    mockActiveState = {
      fast: {
        id: 'f1',
        planId: '16_8',
        targetMinutes: 960,
        startedAt: NOW - 2 * HOUR,
        timezone: '+00:00',
      },
    };
    rerender(<OpenFastCard />);

    expect(screen.getByText('food.fasting.openFastCard.title')).toBeTruthy();
    expect(screen.getByText('02:00')).toBeTruthy();
    fireEvent.click(screen.getByTestId('open-fast-card'));
    expect(mockPush).toHaveBeenCalledWith(FASTING_ROUTE);
  });
});

describe('WeeklyFastingDayMarker', () => {
  it('marks only the chosen weekdays of the selected weekly plan', () => {
    mockSettingValues = {
      [SETTINGS.fastingLastPlan.type]: '5_2',
      [SETTINGS.fastingWeeklyDays.type]: [0, 3],
    };
    const monday = new Date(2026, 0, 5, 10);
    const tuesday = new Date(2026, 0, 6, 10);

    const { rerender } = render(<WeeklyFastingDayMarker date={monday} />);
    expect(screen.getByText('food.fasting.weeklyMarker.title')).toBeTruthy();
    expect(screen.getByText('food.fasting.weeklyMarker.description:{"plan":"5/2"}')).toBeTruthy();

    rerender(<WeeklyFastingDayMarker date={tuesday} />);
    expect(screen.queryByText('food.fasting.weeklyMarker.title')).toBeNull();

    mockSettingValues = {
      [SETTINGS.fastingLastPlan.type]: '16_8',
      [SETTINGS.fastingWeeklyDays.type]: [0, 3],
    };
    rerender(<WeeklyFastingDayMarker date={monday} />);
    expect(screen.queryByText('food.fasting.weeklyMarker.title')).toBeNull();
  });

  it('does not mark stale weekday selections until the chosen weekly plan is complete', () => {
    mockSettingValues = {
      [SETTINGS.fastingLastPlan.type]: '6_1',
      [SETTINGS.fastingWeeklyDays.type]: [0, 3],
    };
    const monday = new Date(2026, 0, 5, 10);
    const { rerender } = render(<WeeklyFastingDayMarker date={monday} />);
    expect(screen.queryByText('food.fasting.weeklyMarker.title')).toBeNull();

    mockSettingValues = {
      [SETTINGS.fastingLastPlan.type]: '6_1',
      [SETTINGS.fastingWeeklyDays.type]: [0],
    };
    rerender(<WeeklyFastingDayMarker date={monday} />);
    expect(screen.getByText('food.fasting.weeklyMarker.title')).toBeTruthy();
    expect(screen.getByText('food.fasting.weeklyMarker.description:{"plan":"6/1"}')).toBeTruthy();
  });
});

describe('FastingFoodPromptHost', () => {
  const FAST = { id: 'f1', startedAt: NOW - 3 * HOUR };

  it('asks once when food is logged during an open fast and ends it at that time', async () => {
    mockFasting.getActive.mockResolvedValue(FAST as never);
    render(<FastingFoodPromptHost />);

    await act(async () => {
      mockFoodLoggedListener?.({ logDate: NOW - 30 * 60_000 });
      await Promise.resolve();
    });
    await screen.findByText('food.fasting.foodPrompt.title');

    fireEvent.click(screen.getByText('food.fasting.foodPrompt.end'));
    await waitFor(() => expect(mockFasting.finishActive).toHaveBeenCalledWith(NOW - 30 * 60_000));
    expect(mockNotifications.cancelTarget).toHaveBeenCalled();
    await waitFor(() =>
      expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingFoodPromptFastId, 'f1')
    );
  });

  it('lets the person keep going without ending the fast', async () => {
    mockFasting.getActive.mockResolvedValue(FAST as never);
    render(<FastingFoodPromptHost />);

    await act(async () => {
      mockFoodLoggedListener?.({ logDate: NOW - 30 * 60_000 });
      await Promise.resolve();
    });
    await screen.findByText('food.fasting.foodPrompt.title');

    fireEvent.click(screen.getByText('food.fasting.foodPrompt.keepGoing'));
    expect(mockFasting.finishActive).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mockSettings.set).toHaveBeenCalledWith(SETTINGS.fastingFoodPromptFastId, 'f1')
    );
  });

  it('hides a pending prompt when the nutrition area locks and keeps it hidden after unlocking', async () => {
    mockFasting.getActive.mockResolvedValue(FAST as never);
    const { rerender } = render(<FastingFoodPromptHost />);

    await act(async () => {
      mockFoodLoggedListener?.({ logDate: NOW - 30 * 60_000 });
      await Promise.resolve();
    });
    await screen.findByText('food.fasting.foodPrompt.title');

    mockNutritionLocked = true;
    rerender(<FastingFoodPromptHost />);
    expect(screen.queryByTestId('confirmation-modal')).toBeNull();

    mockNutritionLocked = false;
    rerender(<FastingFoodPromptHost />);
    expect(screen.queryByTestId('confirmation-modal')).toBeNull();
  });

  it('does not ask again for a fast already answered or for food logged before it', async () => {
    mockFasting.getActive.mockResolvedValue(FAST as never);
    mockSettings.get.mockResolvedValue('f1');
    render(<FastingFoodPromptHost />);

    await act(async () => {
      mockFoodLoggedListener?.({ logDate: NOW - 30 * 60_000 });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByTestId('confirmation-modal')).toBeNull();

    mockSettings.get.mockResolvedValue('');
    await act(async () => {
      mockFoodLoggedListener?.({ logDate: NOW - 4 * HOUR });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByTestId('confirmation-modal')).toBeNull();
  });
});
