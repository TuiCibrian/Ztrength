import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { ReactNode } from 'react';

import { RecipeCookScreen } from '@/components/nutrition/recipe/RecipeCookScreen';

const mockRouterBack = jest.fn();
const mockPreventRemove = jest.fn();
const mockStartTimer = jest.fn();
const mockStopTimer = jest.fn();
const mockUseRecipeTimers = jest.fn();
const mockRefreshDelivery = jest.fn(async () => {});
const mockRequestPermission = jest.fn(async () => true);
const mockDelivery = {
  appEnabled: true,
  permission: 'granted' as 'granted' | 'denied' | 'undetermined' | 'unsupported' | null,
  blocked: false,
  refresh: mockRefreshDelivery,
  requestPermission: mockRequestPermission,
};
const mockLocked = { nutrition: false };
const mockReload = jest.fn();
const mockDetailState: { current: unknown } = { current: { status: 'loading' } };
const mockTimers: {
  current: {
    loaded: boolean;
    now: number;
    runningTimers: unknown[];
    finishedTimers: unknown[];
  };
} = {
  current: { loaded: true, now: 1_000_000, runningTimers: [], finishedTimers: [] },
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockRouterBack }),
  usePreventRemove: (...args: unknown[]) => mockPreventRemove(...args),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#00aa66' },
      background: { ink10: '#eeeeee', primary: '#ffffff' },
      border: { light: '#dddddd' },
      status: { success: '#00aa66' },
      text: { primary: '#111111', secondary: '#666666' },
    },
    iconSize: { md: 20 },
    spacing: { padding: { lg: 20 } },
  }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number, options?: { minimumIntegerDigits?: number }) =>
      String(value).padStart(options?.minimumIntegerDigits ?? 1, '0'),
  }),
}));

jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/hooks/useKeepScreenAwake', () => ({
  useKeepScreenAwake: jest.fn(),
}));

jest.mock('@/hooks/useRecipeDetail', () => ({
  useRecipeDetail: () => ({ state: mockDetailState.current, reload: mockReload }),
}));

jest.mock('@/hooks/useRecipeTimers', () => ({
  useRecipeTimers: (options: unknown) => {
    mockUseRecipeTimers(options);
    return {
      ...mockTimers.current,
      startTimer: mockStartTimer,
      stopTimer: mockStopTimer,
    };
  },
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

jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: () => jest.fn(),
}));

jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: string) => scope === 'nutrition' && mockLocked.nutrition,
  }),
}));

jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: ReactNode }) =>
    mockLocked.nutrition ? <div data-testid="lock-cover">locked</div> : <>{children}</>,
}));

jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children, bottomBar }: { children?: ReactNode; bottomBar?: ReactNode }) => (
    <div>
      {children}
      <div data-testid="bottom-bar">{bottomBar}</div>
    </div>
  ),
}));

jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: ReactNode }) => (
    <header>
      <h1 data-testid="cook-header-title">{title}</h1>
      {actions}
    </header>
  ),
}));

jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    variant,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    variant?: string;
  }) => (
    <button type="button" disabled={disabled} data-variant={variant} onClick={onPress}>
      {label}
    </button>
  ),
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
  }) => (
    <button type="button" aria-label={accessibilityLabel} data-testid={testID} onClick={onPress}>
      {accessibilityLabel}
    </button>
  ),
}));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/theme/SectionLabel', () => ({
  SectionLabel: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    title,
    description,
    buttonLabel,
    onButtonPress,
  }: {
    title: string;
    description: string;
    buttonLabel: string;
    onButtonPress?: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
    </div>
  ),
}));

jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ title, description }: { title: string; description: string }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
    </div>
  ),
}));

jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children?: ReactNode;
  }) => (visible ? <div>{`${title}${children ? '' : ''}`}</div> : null),
}));

jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    message,
  }: {
    visible: boolean;
    title: string;
    message: string;
  }) =>
    visible ? (
      <div>
        <span>{title}</span>
        <span>{message}</span>
      </div>
    ) : null,
}));

jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="log-modal" /> : null,
}));

jest.mock('@/components/nutrition/recipe/RecipeIngredientRow', () => ({
  RecipeIngredientList: ({ scale, nodes }: { scale: number; nodes: unknown[] }) => (
    <div data-testid="ingredient-list">{`scale:${scale} nodes:${nodes.length}`}</div>
  ),
}));

jest.mock('lucide-react-native', () => ({
  CircleAlert: () => null,
  List: () => null,
  Timer: () => null,
  X: () => null,
}));

const readyData = {
  meal: { id: 'meal-1', name: 'Curry', recipeServingsCount: 2 },
  steps: [
    { id: 's1', text: 'Chop the onion', timerSeconds: 480 },
    { id: 's2', text: 'Simmer the onion', timerSeconds: 300 },
  ],
  ingredients: [
    {
      kind: 'food',
      key: 'food:1',
      name: 'Onion',
      grams: 100,
      isDeleted: false,
    },
  ],
  nutrients: { calories: 500, protein: 20, carbs: 50, fat: 20, fiber: 0 },
  rawGrams: 500,
  referenceGrams: 500,
};

const readyState = { status: 'ready', data: readyData };

describe('RecipeCookScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocked.nutrition = false;
    mockDetailState.current = readyState;
    mockTimers.current = { loaded: true, now: 1_000_000, runningTimers: [], finishedTimers: [] };
    mockDelivery.appEnabled = true;
    mockDelivery.permission = 'granted';
    mockDelivery.blocked = false;
  });

  it('shows a finished timer as 0:00 with Ready in its card and in the list until dismissed or restarted', () => {
    mockTimers.current = {
      loaded: true,
      now: 1_000_000,
      runningTimers: [],
      finishedTimers: [
        {
          id: 't1',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 480,
          endAt: 999_000,
        },
      ],
    };
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('recipe-step-timer').textContent).toBe('0:00');
    expect(screen.getAllByText('food.recipe.cook.timerReady')).toHaveLength(1);
    expect(mockPreventRemove.mock.calls.at(-1)?.[0]).toBe(false);

    const startButton = screen.getByRole('button', { name: 'food.recipe.cook.startTimer' });
    expect(startButton.getAttribute('data-variant')).toBe('gradientCta');
    fireEvent.click(startButton);
    expect(mockStartTimer).toHaveBeenCalledWith(0, 480);

    fireEvent.click(screen.getByRole('button', { name: 'food.recipe.cook.dismissTimer' }));
    expect(mockStopTimer).toHaveBeenCalledWith('t1');
  });

  it('shows a running timer with its countdown and Stop, and asks before leaving', () => {
    mockTimers.current = {
      loaded: true,
      now: 1_000_000,
      runningTimers: [
        {
          id: 't1',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 480,
          endAt: 1_060_000,
        },
      ],
      finishedTimers: [],
    };
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('recipe-step-timer').textContent).toBe('1:00');
    expect(screen.queryByText('food.recipe.cook.timerReady')).toBeNull();
    expect(screen.queryByText('food.recipe.cook.timers')).toBeNull();
    expect(mockPreventRemove.mock.calls.at(-1)?.[0]).toBe(true);

    fireEvent.click(screen.getAllByRole('button', { name: 'food.recipe.cook.stopTimer' })[0]);
    expect(mockStopTimer).toHaveBeenCalledWith('t1');
  });

  it('lists only the timers of other steps while the current step keeps its own', () => {
    mockTimers.current = {
      loaded: true,
      now: 1_000_000,
      runningTimers: [
        {
          id: 't1',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 480,
          endAt: 1_060_000,
        },
        {
          id: 't2',
          mealId: 'meal-1',
          stepIndex: 1,
          durationSeconds: 300,
          endAt: 1_050_000,
        },
      ],
      finishedTimers: [],
    };
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByText('food.recipe.cook.timers')).toBeTruthy();
    expect(screen.getByText('food.recipe.cook.timerForStep {"number":"2"}')).toBeTruthy();
    expect(screen.queryByText('food.recipe.cook.timerForStep {"number":"1"}')).toBeNull();
    expect(screen.getByTestId('recipe-step-timer').textContent).toBe('1:00');
  });

  it('hides the footer, ingredients button and step title with the nutrition lock on', () => {
    mockLocked.nutrition = true;
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('lock-cover')).toBeTruthy();
    expect(screen.queryByText(/food\.recipe\.cook\.stepOf/)).toBeNull();
    expect(screen.queryByTestId('cook-header-title')?.textContent).toBe('');
    expect(screen.queryByTestId('recipe-cook-ingredients')).toBeNull();
    expect(screen.queryByRole('button', { name: 'food.recipe.cook.previous' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'food.recipe.cook.next' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'food.recipe.cook.finish' })).toBeNull();
    expect(screen.queryByText('Chop the onion')).toBeNull();

    const source = readFileSync(
      join(__dirname, '../../..', 'components/nutrition/recipe/RecipeCookScreen.tsx'),
      'utf8'
    );
    expect(source.match(/<AreaLockGate\b/g)).toHaveLength(1);
  });

  it('shows the footer, ingredients button and step title when unlocked', () => {
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('cook-header-title').textContent).toContain(
      'food.recipe.cook.stepOf'
    );
    expect(screen.getByTestId('recipe-cook-ingredients')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'food.recipe.cook.previous' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'food.recipe.cook.next' })).toBeTruthy();
    expect(screen.getByText('Chop the onion')).toBeTruthy();
  });

  it('opens at the requested step and keeps the chosen servings for scaled ingredients', () => {
    render(<RecipeCookScreen mealId="meal-1" servingsParam="4" stepParam="2" />);

    expect(screen.getByTestId('cook-header-title').textContent).toContain('"current":"2"');
    expect(screen.getByText('Simmer the onion')).toBeTruthy();
    expect(screen.getByTestId('ingredient-list').textContent).toBe('scale:2 nodes:1');
    expect(mockUseRecipeTimers).toHaveBeenLastCalledWith(
      expect.objectContaining({ mealId: 'meal-1', servings: 4 })
    );
  });

  it('opens with the recipe own saved servings when no servings are given', () => {
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('ingredient-list').textContent).toBe('scale:1 nodes:1');
    expect(mockUseRecipeTimers).toHaveBeenLastCalledWith(
      expect.objectContaining({ mealId: 'meal-1', servings: 2 })
    );
  });

  it('shows the normal not found state for a deleted or unknown meal', () => {
    mockDetailState.current = { status: 'missing' };
    render(<RecipeCookScreen mealId="deleted-meal" />);

    expect(screen.getByText('food.recipe.detail.notFoundTitle')).toBeTruthy();
    expect(screen.getByText('food.recipe.detail.notFoundDescription')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'common.back' })).toBeTruthy();
  });

  it('shows the notices-off line under a shown timer and lets Activar open notification settings', () => {
    mockDelivery.appEnabled = false;
    mockDelivery.blocked = true;
    mockDelivery.permission = 'granted';
    const { rerender } = render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.getByTestId('recipe-cook-notices-off')).toBeTruthy();
    expect(screen.getByText('food.notifications.off')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(screen.getByTestId('notifications-settings-modal')).toBeTruthy();
    expect(mockRequestPermission).not.toHaveBeenCalled();

    mockDelivery.appEnabled = true;
    mockDelivery.blocked = false;
    rerender(<RecipeCookScreen mealId="meal-1" />);
    expect(screen.queryByTestId('recipe-cook-notices-off')).toBeNull();
  });

  it('asks for the system permission from Activar when only the permission is missing', () => {
    mockDelivery.blocked = true;
    mockDelivery.permission = 'undetermined';
    render(<RecipeCookScreen mealId="meal-1" />);

    fireEvent.click(screen.getByRole('button', { name: 'food.notifications.turnOn' }));
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('notifications-settings-modal')).toBeNull();
  });

  it('shows no notices-off line when no timer is shown', () => {
    mockDelivery.blocked = true;
    mockDetailState.current = {
      status: 'ready',
      data: {
        ...readyData,
        steps: [{ id: 's1', text: 'Chop the onion', timerSeconds: null }],
      },
    };
    render(<RecipeCookScreen mealId="meal-1" />);

    expect(screen.queryByTestId('recipe-cook-notices-off')).toBeNull();
  });

  it('uses the no-notice leave message while notices are off', () => {
    mockTimers.current = {
      loaded: true,
      now: 1_000_000,
      runningTimers: [
        {
          id: 't1',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 480,
          endAt: 1_060_000,
        },
      ],
      finishedTimers: [],
    };
    mockDelivery.blocked = true;
    mockDelivery.permission = 'denied';
    render(<RecipeCookScreen mealId="meal-1" />);

    act(() => {
      mockPreventRemove.mock.calls.at(-1)?.[1]({ repeat: jest.fn() });
    });

    expect(screen.getByText('food.recipe.cook.leaveMessageNoAlerts')).toBeTruthy();
    expect(screen.queryByText('food.recipe.cook.leaveMessage')).toBeNull();
  });

  it('keeps the original leave message when notices can arrive', () => {
    mockTimers.current = {
      loaded: true,
      now: 1_000_000,
      runningTimers: [
        {
          id: 't1',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 480,
          endAt: 1_060_000,
        },
      ],
      finishedTimers: [],
    };
    render(<RecipeCookScreen mealId="meal-1" />);

    act(() => {
      mockPreventRemove.mock.calls.at(-1)?.[1]({ repeat: jest.fn() });
    });

    expect(screen.getByText('food.recipe.cook.leaveMessage')).toBeTruthy();
    expect(screen.queryByText('food.recipe.cook.leaveMessageNoAlerts')).toBeNull();
  });
});
