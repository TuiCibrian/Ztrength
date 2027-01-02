/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { INTUITIVE_EATING_MODE_SETTING_TYPE } from '@/constants/settings';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useActivityTargetScreen } from '@/hooks/useActivityTargetScreen';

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
  NutritionTargetService: { resolveForDayDetails: jest.fn() },
}));
jest.mock('@/utils/historicalNutritionParams', () => ({
  HISTORICAL_NUTRITION_LOOKBACK_DAYS: 30,
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getGoalForDate = NutritionGoalService.getGoalForDate as jest.Mock;
const resolveDetails = NutritionTargetService.resolveForDayDetails as jest.Mock;
const base = { totalCalories: 2400, protein: 165, carbs: 266, fats: 75, fiber: 30 };
const details = { base, resolved: { ...base, totalCalories: 2640, carbs: 326 } };

async function renderScreen() {
  const rendered = renderHook(() => useActivityTargetScreen(new Date(2026, 11, 10, 12, 0, 0)));
  await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
  await waitFor(() => expect(rendered.result.current.resolved).toEqual(details.resolved));
  return rendered;
}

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
  const calls = resolveDetails.mock.calls.length;
  act(() => entry!.subject.next([]));
  await waitFor(() => expect(resolveDetails.mock.calls.length).toBeGreaterThan(calls));
}

describe('useActivityTargetScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFake.current = createFakeDatabase();
    getGoalForDate.mockResolvedValue(fakeGoal('g1'));
    resolveDetails.mockResolvedValue(details);
  });

  it('loads the goal and both the base and adjusted targets', async () => {
    const { result } = await renderScreen();

    expect(result.current.goal).not.toBeNull();
    expect(result.current.base).toEqual(base);
    expect(result.current.resolved).toEqual(details.resolved);
    expect(result.current.failed).toBe(false);
    expect(getGoalForDate).toHaveBeenCalledWith(new Date(2026, 11, 10));
  });

  it('watches workouts, steps, weight, profile, settings and target periods, and re-resolves', async () => {
    const { result } = await renderScreen();
    expect(mockFake.current.subscriptionsTo('workout_logs')).toHaveLength(1);
    expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(2);
    expect(mockFake.current.subscriptionsTo('users')).toHaveLength(1);
    expect(mockFake.current.subscriptionsTo('settings')).toHaveLength(1);
    expect(mockFake.current.subscriptionsTo('nutrition_target_periods')).toHaveLength(1);

    const calls = resolveDetails.mock.calls.length;
    act(() => mockFake.current.subscriptionsTo('workout_logs')[0].subject.next([]));
    await waitFor(() => expect(resolveDetails.mock.calls.length).toBeGreaterThan(calls));

    await expectSubjectToReResolve(metricSubscription('daily_steps'));
    await expectSubjectToReResolve(metricSubscription('weight'));
    await expectSubjectToReResolve(mockFake.current.subscriptionsTo('users')[0]);

    const afterProfile = resolveDetails.mock.calls.length;
    act(() => mockFake.current.subscriptionsTo('settings')[0].subject.next([]));
    await waitFor(() => expect(resolveDetails.mock.calls.length).toBeGreaterThan(afterProfile));
    await waitFor(() => expect(result.current.resolved).toEqual(details.resolved));
  });

  it('re-resolves when weight, profile fields or intuitive eating change', async () => {
    await renderScreen();
    expect(mockFake.current.subscriptionsTo('users')).toHaveLength(1);

    await expectSubjectToReResolve(metricSubscription('weight'));
    await expectSubjectToReResolve(mockFake.current.subscriptionsTo('users')[0]);
    await expectSubjectToReResolve(settingsSubscriptionWith(INTUITIVE_EATING_MODE_SETTING_TYPE));
  });

  it('does not re-resolve or resubscribe on an ordinary render of the same day', async () => {
    const date = new Date(2026, 11, 10, 9, 0, 0);
    const { result, rerender } = renderHook(
      ({ day }: { day: Date }) => useActivityTargetScreen(day),
      { initialProps: { day: date } }
    );
    await waitFor(() => expect(result.current.resolved).toEqual(details.resolved));
    const calls = resolveDetails.mock.calls.length;
    const subscriptions = mockFake.current.subscribed.length;

    await act(async () => {
      rerender({ day: new Date(2026, 11, 10, 21, 0, 0) });
    });

    expect(resolveDetails.mock.calls.length).toBe(calls);
    expect(mockFake.current.subscribed).toHaveLength(subscriptions);
  });

  it('watches nothing while hidden', async () => {
    renderHook(() => useActivityTargetScreen(new Date(2026, 11, 10, 12, 0, 0), false));
    await waitFor(() => expect(getGoalForDate).toHaveBeenCalled());

    expect(mockFake.current.subscriptionsTo('workout_logs')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('user_metrics')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('users')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('settings')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('nutrition_target_periods')).toEqual([]);
  });

  it('reports a load failure and retries the goal lookup', async () => {
    getGoalForDate.mockRejectedValueOnce(new Error('boom'));

    const { result } = renderHook(() => useActivityTargetScreen(new Date(2026, 11, 10, 12, 0, 0)));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.goal).toBeNull();

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.goal).not.toBeNull());
    await waitFor(() => expect(result.current.failed).toBe(false));
  });

  it('finishes without a goal when none exists for the day', async () => {
    getGoalForDate.mockResolvedValue(null);

    const { result } = renderHook(() => useActivityTargetScreen(new Date(2026, 11, 10, 12, 0, 0)));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.goal).toBeNull();
    expect(result.current.resolved).toBeNull();
    expect(result.current.failed).toBe(false);
    expect(resolveDetails).not.toHaveBeenCalled();
  });

  it('unsubscribes everything on unmount', async () => {
    const { unmount } = await renderScreen();
    unmount();

    expect(
      mockFake.current.subscribed.every((entry) => entry.unsubscribe.mock.calls.length === 1)
    ).toBe(true);
  });
});
