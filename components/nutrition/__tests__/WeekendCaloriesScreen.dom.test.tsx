import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeekendCaloriesScreen } from '@/components/nutrition/WeekendCaloriesScreen';
import { SettingsService } from '@/database/services/SettingsService';
import { THEMES } from '@/theme';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { widgetEvents } from '@/utils/widgetEvents';

const mockHook = {
  current: {
    goal: { id: 'goal-1' } as any,
    base: null as any,
    minimumCalories: 1500,
    minimumDisabled: false,
    isLoading: false,
    failed: false,
    retry: jest.fn(),
  },
};
const mockObserved: Record<string, unknown> = {
  intuitive_eating_mode: false,
  weekend_calorie_extra: 300,
  disable_minimum_calories: false,
};
const mockUnit = { current: 'kcal' as 'kcal' | 'kj', label: 'kcal' };
const mockBack = jest.fn();

jest.mock('@/hooks/useWeekendCaloriesScreen', () => ({
  useWeekendCaloriesScreen: () => mockHook.current,
}));
jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockObserved[setting.type],
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    energyUnit: mockUnit.current,
    unitLabel: mockUnit.current,
    formatEnergy: (kcal: number) =>
      String(Math.round(mockUnit.current === 'kj' ? kcal * 4.184 : kcal)),
    formatEnergyWithUnit: (kcal: number) =>
      `${Math.round(mockUnit.current === 'kj' ? kcal * 4.184 : kcal)} ${mockUnit.label}`,
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US' }),
}));
let mockTheme = THEMES['kinetic-depth'];
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setSettingValues: jest.fn(async () => {}) },
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/utils/inBackground', () => ({
  inBackground: (task: PromiseLike<unknown>) => Promise.resolve(task),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: object) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children?: unknown }) => <div>{children as ReactNode}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: unknown }) => <div>{children as ReactNode}</div>,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: unknown }) => <div>{children as ReactNode}</div>,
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
  }) => (
    <button
      role="switch"
      aria-checked={value}
      aria-label={accessibilityLabel}
      data-testid={testID}
      disabled={disabled}
      onClick={() => onValueChange(!value)}
    />
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    disabled,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      data-testid={testID}
      disabled={disabled}
      onClick={onPress}
    >
      icon
    </button>
  ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({
    title,
    description,
    onButtonPress,
  }: {
    title: string;
    description: string;
    onButtonPress?: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button onClick={onButtonPress}>retry</button>
    </div>
  ),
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
    onButtonPress: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button onClick={onButtonPress}>{buttonLabel}</button>
    </div>
  ),
}));

const base = { totalCalories: 2400, protein: 165, carbs: 266, fats: 75, fiber: 30 };

function setHook(overrides: Record<string, unknown> = {}) {
  mockHook.current = {
    goal: { id: 'goal-1' } as any,
    base,
    minimumCalories: 1500,
    minimumDisabled: false,
    isLoading: false,
    failed: false,
    retry: jest.fn(),
    ...overrides,
  };
}

function renderScreen() {
  return render(<WeekendCaloriesScreen />);
}

describe('WeekendCaloriesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTheme = THEMES['kinetic-depth'];
    mockUnit.current = 'kcal';
    mockUnit.label = 'kcal';
    mockObserved.intuitive_eating_mode = false;
    mockObserved.weekend_calorie_extra = 300;
    mockObserved.disable_minimum_calories = false;
    setHook();
  });

  it('shows a loading state while resolving', () => {
    setHook({ isLoading: true });
    renderScreen();

    expect(screen.getByText('common.loading')).toBeTruthy();
  });

  it('shows an error state and retries', () => {
    const retry = jest.fn();
    setHook({ failed: true, retry });
    renderScreen();

    expect(screen.getByText('weekendCalories.errorTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('retry'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('says it is unavailable with intuitive eating or without a goal', () => {
    mockObserved.intuitive_eating_mode = true;
    const { rerender } = renderScreen();
    expect(screen.getByText('weekendCalories.unavailableTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('common.back'));
    expect(mockBack).toHaveBeenCalled();

    mockObserved.intuitive_eating_mode = false;
    setHook({ goal: null, base: null });
    rerender(<WeekendCaloriesScreen />);
    expect(screen.getByText('weekendCalories.unavailableTitle')).toBeTruthy();
  });

  it('shows the empty off state without a stepper and with equal days', () => {
    mockObserved.weekend_calorie_extra = 0;
    renderScreen();

    expect(screen.getByRole('switch', { name: 'weekendCalories.toggle' })).toBeTruthy();
    expect(screen.queryByTestId('weekend-calories-extra')).toBeNull();
    expect(screen.getByTestId('weekend-calories-weekday-value').textContent).toBe('2400 kcal');
    expect(screen.getByTestId('weekend-calories-weekend-value').textContent).toBe('2400 kcal');
    expect(screen.getByTestId('weekend-calories-minimum-note').textContent).toBe(
      'weekendCalories.minimumNote'
    );
    expect(screen.getAllByTestId(/^weekend-calories-bar-/)).toHaveLength(7);
  });

  it('shows 2280 and 2700 with the stepper while on', () => {
    renderScreen();

    expect(
      screen.getByRole('switch', { name: 'weekendCalories.toggle' }).getAttribute('aria-checked')
    ).toBe('true');
    expect(screen.getByTestId('weekend-calories-extra').textContent).toBe(
      'weekendCalories.extraAmount {"amount":"300 kcal"}'
    );
    expect(screen.getByTestId('weekend-calories-weekday-value').textContent).toBe('2280 kcal');
    expect(screen.getByTestId('weekend-calories-weekend-value').textContent).toBe('2700 kcal');
    expect(screen.queryByTestId('weekend-calories-floor-note')).toBeNull();
    expect(screen.queryByTestId('weekend-calories-max-note')).toBeNull();
  });

  it('turns on with 300 and saves today as the start day', async () => {
    mockObserved.weekend_calorie_extra = 0;
    renderScreen();

    fireEvent.click(screen.getByRole('switch', { name: 'weekendCalories.toggle' }));

    await waitFor(() => expect(SettingsService.setSettingValues).toHaveBeenCalledTimes(1));
    expect(SettingsService.setSettingValues).toHaveBeenCalledWith([
      { type: 'weekend_calorie_extra', value: '300' },
      { type: 'weekend_calorie_enabled_from', value: formatLocalCalendarDayIso(new Date()) },
    ]);
    await waitFor(() => expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalled());
  });

  it('turns off to zero and clears the start day', async () => {
    renderScreen();

    fireEvent.click(screen.getByRole('switch', { name: 'weekendCalories.toggle' }));

    await waitFor(() => expect(SettingsService.setSettingValues).toHaveBeenCalledTimes(1));
    expect(SettingsService.setSettingValues).toHaveBeenCalledWith([
      { type: 'weekend_calorie_extra', value: '0' },
      { type: 'weekend_calorie_enabled_from', value: '' },
    ]);
  });

  it('steps the extra by 50 up and down', async () => {
    renderScreen();

    fireEvent.click(screen.getByTestId('weekend-calories-increase'));
    await waitFor(() => expect(SettingsService.setSettingValues).toHaveBeenCalledTimes(1));
    expect(SettingsService.setSettingValues).toHaveBeenLastCalledWith([
      { type: 'weekend_calorie_extra', value: '350' },
    ]);

    fireEvent.click(screen.getByTestId('weekend-calories-decrease'));
    await waitFor(() => expect(SettingsService.setSettingValues).toHaveBeenCalledTimes(2));
    expect(SettingsService.setSettingValues).toHaveBeenLastCalledWith([
      { type: 'weekend_calorie_extra', value: '250' },
    ]);
  });

  it('stops at the minimum floor and explains why', () => {
    setHook({ base: { ...base, totalCalories: 1600 }, minimumCalories: 1500 });
    renderScreen();

    expect(screen.getByTestId('weekend-calories-extra').textContent).toBe(
      'weekendCalories.extraAmount {"amount":"250 kcal"}'
    );
    expect(screen.getByTestId('weekend-calories-weekday-value').textContent).toBe('1500 kcal');
    expect(screen.getByTestId('weekend-calories-weekend-value').textContent).toBe('1850 kcal');
    expect(screen.getByTestId('weekend-calories-floor-note').textContent).toBe(
      'weekendCalories.floorLimitNote'
    );
    expect((screen.getByTestId('weekend-calories-increase') as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('shows the real limit, floor note and figures with training days', () => {
    setHook({
      base: { ...base, totalCalories: 1900, carbs: 250 },
      minimumCalories: 1500,
      trainingDays: [0, 2, 4],
    });
    mockObserved.weekend_calorie_extra = 1000;
    renderScreen();

    expect(screen.getByTestId('weekend-calories-extra').textContent).toBe(
      'weekendCalories.extraAmount {"amount":"400 kcal"}'
    );
    expect(screen.getByTestId('weekend-calories-weekday-value').textContent).toBe('1830 kcal');
    expect(screen.getByTestId('weekend-calories-weekend-value').textContent).toBe('2076 kcal');
    expect(screen.getByTestId('weekend-calories-floor-note').textContent).toBe(
      'weekendCalories.floorLimitNote'
    );
    expect((screen.getByTestId('weekend-calories-increase') as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('stops at the rule maximum and says so', () => {
    setHook({ base: { ...base, totalCalories: 6000 } });
    mockObserved.weekend_calorie_extra = 1500;
    renderScreen();

    expect(screen.getByTestId('weekend-calories-max-note').textContent).toBe(
      'weekendCalories.maxLimitNote'
    );
    expect(screen.queryByTestId('weekend-calories-floor-note')).toBeNull();
    expect((screen.getByTestId('weekend-calories-increase') as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('shows the disabled-minimum note when the floor is turned off', () => {
    setHook({ minimumDisabled: true, minimumCalories: 0 });
    mockObserved.weekend_calorie_extra = 0;
    renderScreen();

    expect(screen.getByTestId('weekend-calories-minimum-note').textContent).toBe(
      'weekendCalories.minimumDisabledNote'
    );
  });

  it('makes weekday bars clearly weaker than weekend bars in light and dark themes', () => {
    for (const theme of [
      THEMES['kinetic-light'],
      THEMES['kinetic-silver-light'],
      THEMES['kinetic-depth'],
    ]) {
      mockTheme = theme;
      const { unmount } = renderScreen();
      const weekday = screen.getByTestId('weekend-calories-fill-0');
      const weekend = screen.getByTestId('weekend-calories-fill-5');
      const probe = document.createElement('div');
      probe.style.backgroundColor = theme.colors.accent.primary;
      expect(weekend.style.backgroundColor).toBe(probe.style.backgroundColor);
      probe.style.backgroundColor = theme.colors.accent.primary30;
      expect(weekday.style.backgroundColor).toBe(probe.style.backgroundColor);
      expect(weekday.style.backgroundColor).not.toBe(weekend.style.backgroundColor);
      unmount();
    }
  });

  it('shows every figure in kJ when that unit is selected', () => {
    mockUnit.current = 'kj';
    mockUnit.label = 'kJ';
    renderScreen();

    expect(screen.getByTestId('weekend-calories-extra').textContent).toBe(
      'weekendCalories.extraAmount {"amount":"1255 kJ"}'
    );
    expect(screen.getByTestId('weekend-calories-weekday-value').textContent).toBe('9540 kJ');
    expect(screen.getByTestId('weekend-calories-weekend-value').textContent).toBe('11297 kJ');
    expect(screen.getByTestId('weekend-calories-average').textContent).toBe(
      'weekendCalories.weekAverage {"value":"10042 kJ"}'
    );
  });
});
