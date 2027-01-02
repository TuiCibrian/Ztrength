/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import {
  ACTIVITY_TARGET_SETTING_TYPE,
  ACTIVITY_TARGET_STEPS_SETTING_TYPE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  INTUITIVE_EATING_MODE_SETTING_TYPE,
  TRAINING_CARB_DAYS_SETTING_TYPE,
  WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
  WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
} from '@/constants/settings';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useNutritionGoalForDate } from '@/hooks/useNutritionGoalForDate';

import {
  createFakeDatabase,
  fakeGoal,
  type FakeTable,
  whereCondition,
} from './nutritionGoalHookHarness';

const mockFake = { current: createFakeDatabase() };

jest.mock('@/database', () => ({
  database: { get: (name: string) => mockFake.current.database.get(name) },
}));
jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ kind: 'where', field, condition })),
    eq: jest.fn((value: unknown) => ({ op: 'eq', value })),
    notEq: jest.fn((value: unknown) => ({ op: 'notEq', value })),
    lte: jest.fn((value: unknown) => ({ op: 'lte', value })),
    gte: jest.fn((value: unknown) => ({ op: 'gte', value })),
    lt: jest.fn((value: unknown) => ({ op: 'lt', value })),
    oneOf: jest.fn((values: unknown[]) => ({ op: 'oneOf', values })),
    sortBy: jest.fn((field: string, direction: unknown) => ({ kind: 'sortBy', field, direction })),
    take: jest.fn((count: number) => ({ kind: 'take', count })),
    desc: 'desc',
    asc: 'asc',
  },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getGoalForDate: jest.fn() },
}));
jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn(), resolveForDay: jest.fn() },
}));
jest.mock('@/utils/historicalNutritionParams', () => ({
  HISTORICAL_NUTRITION_LOOKBACK_DAYS: 30,
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getGoalForDate = NutritionGoalService.getGoalForDate as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const resolveForDay = NutritionTargetService.resolveForDay as jest.Mock;
const targets = { totalCalories: 2000 };

function metricSubscription(metricType: string): FakeTable | undefined {
  return mockFake.current.subscriptionsTo('user_metrics').find((entry) => {
    const condition = whereCondition(entry, 'type');
    if (condition === metricType) {
      return true;
    }
    const conditionObject = condition as { op?: string; value?: unknown } | undefined;
    return conditionObject?.op === 'eq' && conditionObject.value === metricType;
  });
}

function settingsSubscriptionWith(settingType: string): FakeTable | undefined {
  return mockFake.current.subscriptionsTo('settings').find((entry) => {
    const condition = whereCondition(entry, 'type') as
      { op?: string; values?: unknown[] } | undefined;
    return condition?.op === 'oneOf' && condition.values?.includes(settingType);
  });
}

async function expectSubjectToReResolve(entry: FakeTable | undefined) {
  expect(entry).toBeDefined();
  const calls = resolveForDay.mock.calls.length;
  act(() => entry!.subject.next([]));
  await waitFor(() => expect(resolveForDay.mock.calls.length).toBeGreaterThan(calls));
}

describe('useNutritionGoalForDate activity reactivity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFake.current = createFakeDatabase();
    getGoalForDate.mockResolvedValue(fakeGoal('g1'));
    resolve.mockResolvedValue(targets);
    resolveForDay.mockResolvedValue(targets);
  });

  it('watches workouts, steps, weight, profile and settings for day targets and re-resolves on changes', async () => {
    const { result } = renderHook(() =>
      useNutritionGoalForDate({ date: new Date(2026, 11, 10), forTrainingDay: true })
    );
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));
    expect(mockFake.current.subscriptionsTo('workout_logs')).toHaveLength(1);
    expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(2);
    expect(mockFake.current.subscriptionsTo('users')).toHaveLength(1);
    expect(mockFake.current.subscriptionsTo('settings')).toHaveLength(1);

    const calls = resolveForDay.mock.calls.length;
    act(() => mockFake.current.subscriptionsTo('workout_logs')[0].subject.next([]));
    await waitFor(() => expect(resolveForDay.mock.calls.length).toBeGreaterThan(calls));

    await expectSubjectToReResolve(metricSubscription('daily_steps'));
    await expectSubjectToReResolve(metricSubscription('weight'));
    await expectSubjectToReResolve(mockFake.current.subscriptionsTo('users')[0]);

    const afterProfile = resolveForDay.mock.calls.length;
    act(() => mockFake.current.subscriptionsTo('settings')[0].subject.next([]));
    await waitFor(() => expect(resolveForDay.mock.calls.length).toBeGreaterThan(afterProfile));
  });

  it('re-resolves when weight, profile fields or intuitive eating change', async () => {
    const { result } = renderHook(() =>
      useNutritionGoalForDate({ date: new Date(2026, 11, 10), forTrainingDay: true })
    );
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));

    await expectSubjectToReResolve(metricSubscription('weight'));
    await expectSubjectToReResolve(mockFake.current.subscriptionsTo('users')[0]);
    await expectSubjectToReResolve(settingsSubscriptionWith(INTUITIVE_EATING_MODE_SETTING_TYPE));

    const settingsEntry = settingsSubscriptionWith(INTUITIVE_EATING_MODE_SETTING_TYPE);
    const condition = whereCondition(settingsEntry!, 'type') as { values?: unknown[] };
    expect(condition.values).toEqual(
      expect.arrayContaining([
        TRAINING_CARB_DAYS_SETTING_TYPE,
        DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
        ACTIVITY_TARGET_SETTING_TYPE,
        ACTIVITY_TARGET_STEPS_SETTING_TYPE,
        INTUITIVE_EATING_MODE_SETTING_TYPE,
        WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
        WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
      ])
    );
  });

  it('does not re-read or resubscribe on an ordinary render of the same day', async () => {
    const date = new Date(2026, 11, 10, 9, 0, 0);
    const { result, rerender } = renderHook(
      ({ day }: { day: Date }) => useNutritionGoalForDate({ date: day, forTrainingDay: true }),
      { initialProps: { day: date } }
    );
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));
    const calls = resolveForDay.mock.calls.length;
    const subscriptions = mockFake.current.subscribed.length;

    await act(async () => {
      rerender({ day: new Date(2026, 11, 10, 21, 0, 0) });
    });

    expect(resolveForDay.mock.calls.length).toBe(calls);
    expect(mockFake.current.subscribed).toHaveLength(subscriptions);
  });

  it('does not watch activity inputs for the base target', async () => {
    renderHook(() =>
      useNutritionGoalForDate({ date: new Date(2026, 11, 10), forTrainingDay: false })
    );
    await waitFor(() => expect(getGoalForDate).toHaveBeenCalled());

    expect(mockFake.current.subscriptionsTo('workout_logs')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('user_metrics')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('users')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('settings')).toEqual([]);
  });

  it('does not watch activity inputs while hidden', async () => {
    renderHook(() =>
      useNutritionGoalForDate({
        date: new Date(2026, 11, 10),
        forTrainingDay: true,
        visible: false,
      })
    );
    await waitFor(() => expect(getGoalForDate).toHaveBeenCalled());

    expect(mockFake.current.subscriptionsTo('workout_logs')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('user_metrics')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('users')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('settings')).toEqual([]);
  });
});
