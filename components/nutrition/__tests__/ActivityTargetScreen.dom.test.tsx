import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ActivityTargetScreen } from '@/components/nutrition/ActivityTargetScreen';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import {
  activityLogContribution,
  buildActivityDay,
  computeActivityTarget,
  type ActivityTargetResult,
} from '@/utils/activityTarget';
import { widgetEvents } from '@/utils/widgetEvents';

const mockHook = {
  current: {
    goal: { id: 'goal-1' } as any,
    base: null as any,
    resolved: null as any,
    isLoading: false,
    failed: false,
    retry: jest.fn(),
  },
};
const mockObserved: Record<string, boolean> = {
  activity_target: true,
  activity_target_steps: true,
  intuitive_eating_mode: false,
};
const mockUnit = { current: 'kcal' as 'kcal' | 'kj' };
const mockBack = jest.fn();

jest.mock('@/hooks/useActivityTargetScreen', () => ({
  useActivityTargetScreen: () => mockHook.current,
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
      `${Math.round(mockUnit.current === 'kj' ? kcal * 4.184 : kcal)} ${mockUnit.current}`,
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}) },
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
    onButtonPress?: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button onClick={onButtonPress}>{buttonLabel}</button>
    </div>
  ),
}));
jest.mock('@/components/theme/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      subtitle?: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <div key={item.key}>
          <span>{item.label}</span>
          {item.subtitle ? <span>{item.subtitle}</span> : null}
          <button
            role="switch"
            aria-checked={item.value}
            aria-label={item.label}
            onClick={() => item.onValueChange(!item.value)}
          />
        </div>
      ))}
    </div>
  ),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: object) => (values ? `${key} ${JSON.stringify(values)}` : key),
  }),
}));

const base = {
  totalCalories: 2400,
  protein: 165,
  carbs: 266,
  fats: 75,
  fiber: 30,
  mode: 'daily' as const,
  isDynamic: false,
  usedEmpiricalData: false,
  tdee: 0,
};

const dayStart = new Date(2026, 11, 10, 10, 0).getTime();

function sketchActivity(): ActivityTargetResult {
  const workout = activityLogContribution({
    id: 'w1',
    name: 'Push A',
    startedAt: dayStart,
    completedAt: dayStart + 60 * 60 * 1000,
    caloriesBurned: 310,
  })!;
  const today = buildActivityDay({
    contributions: [workout],
    rawSteps: 4750,
    countSteps: true,
  });
  return computeActivityTarget({
    base,
    activityLevel: 2,
    today,
    history: {
      dayTotalsKcal: Array.from({ length: 28 }, () => 260),
      recordedDays: 28,
    },
    minimumCalories: 1500,
    minimumDisabled: false,
  });
}

function showActivity() {
  const activity = sketchActivity();
  mockHook.current = {
    ...mockHook.current,
    goal: { id: 'goal-1' } as any,
    base,
    resolved: {
      ...base,
      totalCalories: activity.totalCalories,
      carbs: activity.carbs,
      activity,
    },
    isLoading: false,
    failed: false,
  };
  return activity;
}

describe('ActivityTargetScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockObserved.activity_target = true;
    mockObserved.activity_target_steps = true;
    mockObserved.intuitive_eating_mode = false;
    mockUnit.current = 'kcal';
    mockHook.current = {
      goal: { id: 'goal-1' } as any,
      base,
      resolved: base as any,
      isLoading: false,
      failed: false,
      retry: jest.fn(),
    };
  });

  it('shows a loading state while resolving', () => {
    mockHook.current = { ...mockHook.current, isLoading: true };
    render(<ActivityTargetScreen date={new Date()} isToday />);
    expect(screen.getByText('common.loading')).toBeTruthy();
  });

  it('shows an error state and retries', () => {
    const retry = jest.fn();
    mockHook.current = { ...mockHook.current, failed: true, retry };
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('activityTarget.errorTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('retry'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('says it is unavailable with intuitive eating or without a goal', () => {
    mockObserved.intuitive_eating_mode = true;
    const { rerender } = render(<ActivityTargetScreen date={new Date()} isToday />);
    expect(screen.getByText('activityTarget.unavailableTitle')).toBeTruthy();
    fireEvent.click(screen.getByText('common.back'));
    expect(mockBack).toHaveBeenCalled();

    mockObserved.intuitive_eating_mode = false;
    mockHook.current = { ...mockHook.current, goal: null, base: null, resolved: null };
    rerender(<ActivityTargetScreen date={new Date()} isToday />);
    expect(screen.getByText('activityTarget.unavailableTitle')).toBeTruthy();
  });

  it('invites the switch while off and shows the average target in the hint', async () => {
    mockObserved.activity_target = false;
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('activityTarget.settings.adjust')).toBeTruthy();
    expect(screen.getByText('activityTarget.settings.offHint {"energy":"2400 kcal"}')).toBeTruthy();
    expect(screen.queryByText('activityTarget.rows.idleTitle')).toBeNull();
    expect(screen.getByText('activityTarget.settings.tip')).toBeTruthy();

    fireEvent.click(screen.getByRole('switch', { name: 'activityTarget.settings.adjust' }));
    await waitFor(() =>
      expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.activityTarget, true)
    );
    await waitFor(() => expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalled());
  });

  it('says today only on today in the header and total row', () => {
    showActivity();
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('activityTarget.titleToday')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.totalToday')).toBeTruthy();
    expect(screen.queryByText('activityTarget.titleDay')).toBeNull();
    expect(screen.queryByText('activityTarget.rows.totalDay')).toBeNull();
  });

  it.each([
    ['past', -1],
    ['future', 1],
  ] as const)('uses the neutral title and total on a %s day', (_label, offset) => {
    showActivity();
    const day = new Date();
    day.setDate(day.getDate() + offset);
    render(<ActivityTargetScreen date={day} isToday={false} />);

    expect(screen.getByText('activityTarget.titleDay')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.totalDay')).toBeTruthy();
    expect(screen.queryByText('activityTarget.titleToday')).toBeNull();
    expect(screen.queryByText('activityTarget.rows.totalToday')).toBeNull();
  });

  it('shows the whole sum, where the calories go and both switches when on', () => {
    showActivity();
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('activityTarget.rows.idleTitle')).toBeTruthy();
    expect(screen.getByText('Push A')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.workoutHint {"minutes":60}')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.stepsTitle {"steps":"4750"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.stepsHint')).toBeTruthy();
    expect(screen.getByText('2140')).toBeTruthy();
    expect(screen.getByText('+ 310')).toBeTruthy();
    expect(screen.getByText('+ 190')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.totalToday')).toBeTruthy();
    expect(screen.getByText('2640 kcal')).toBeTruthy();
    expect(screen.getByText('activityTarget.whereGoes.title {"energy":"500"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.whereGoes.carbValue {"grams":"125"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.whereGoes.sameValue {"grams":"165"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.whereGoes.sameValue {"grams":"75"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.settings.offHint {"energy":"2400 kcal"}')).toBeTruthy();
    expect(screen.getByText('activityTarget.settings.steps')).toBeTruthy();
  });

  it('keeps the rows adding up to the target shown in kJ', () => {
    mockUnit.current = 'kj';
    showActivity();
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('8954')).toBeTruthy();
    expect(screen.getByText('+ 1297')).toBeTruthy();
    expect(screen.getByText('+ 795')).toBeTruthy();
    expect(screen.getByText('11046 kj')).toBeTruthy();
  });

  it('says when the target is limited and adds the limit row to the total', () => {
    const today = buildActivityDay({ contributions: [], rawSteps: null, countSteps: true });
    const activity = computeActivityTarget({
      base: { totalCalories: 2000, protein: 150, carbs: 200, fats: 62, fiber: 30 },
      activityLevel: 2,
      today,
      history: {
        dayTotalsKcal: Array.from({ length: 28 }, () => 900),
        recordedDays: 28,
      },
      minimumCalories: 1500,
      minimumDisabled: false,
    });
    mockHook.current = {
      ...mockHook.current,
      base: { ...base, totalCalories: 2000 },
      resolved: {
        ...base,
        totalCalories: activity.totalCalories,
        carbs: activity.carbs,
        activity,
      },
    };
    render(<ActivityTargetScreen date={new Date()} isToday />);

    expect(screen.getByText('activityTarget.rows.limitMinimumTitle')).toBeTruthy();
    expect(screen.getByText('activityTarget.rows.limitMinimumHint')).toBeTruthy();
    expect(screen.getByText('+ 400')).toBeTruthy();
    expect(screen.getByText('activityTarget.limitNote.minimumCalories')).toBeTruthy();
  });

  it('lets the person turn counting steps off', async () => {
    showActivity();
    render(<ActivityTargetScreen date={new Date()} isToday />);

    fireEvent.click(screen.getByRole('switch', { name: 'activityTarget.settings.steps' }));
    await waitFor(() =>
      expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.activityTargetSteps, false)
    );
  });
});
