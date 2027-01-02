/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useActivityTargetScreen } from '@/hooks/useActivityTargetScreen';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useWeekendCaloriesScreen } from '@/hooks/useWeekendCaloriesScreen';

jest.mock('@/hooks/useActivityTargetScreen', () => ({
  useActivityTargetScreen: jest.fn(),
}));
jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: jest.fn(),
}));
jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolveMinimumCalories: jest.fn() },
}));

const mockedActivity = jest.mocked(useActivityTargetScreen);
const mockedObserved = jest.mocked(useObservedSetting);
const mockedResolveMinimum = jest.mocked(NutritionTargetService.resolveMinimumCalories);
const retry = jest.fn();
const base = { totalCalories: 2400, protein: 165, carbs: 266, fats: 75, fiber: 30 };

function activityState(overrides: Record<string, unknown> = {}) {
  return {
    goal: { id: 'g1' } as any,
    base,
    resolved: base,
    isLoading: false,
    failed: false,
    retry,
    ...overrides,
  };
}

describe('useWeekendCaloriesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedActivity.mockReturnValue(activityState() as any);
    mockedObserved.mockReturnValue({ value: false, isLoading: false } as any);
    mockedResolveMinimum.mockResolvedValue(1500);
  });

  it('resolves the goal, base target and minimum floor', async () => {
    const { result } = renderHook(() => useWeekendCaloriesScreen());

    await waitFor(() => expect(result.current.minimumCalories).toBe(1500));
    expect(result.current.goal).toEqual({ id: 'g1' });
    expect(result.current.base).toEqual(base);
    expect(result.current.minimumDisabled).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.failed).toBe(false);
    expect(mockedResolveMinimum).toHaveBeenCalledWith(base);
  });

  it('uses zero when the minimum floor is disabled', async () => {
    mockedObserved.mockReturnValue({ value: true, isLoading: false } as any);

    const { result } = renderHook(() => useWeekendCaloriesScreen());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.minimumCalories).toBe(0);
    expect(result.current.minimumDisabled).toBe(true);
    expect(mockedResolveMinimum).not.toHaveBeenCalled();
  });

  it('stays loading while the base target is loading or failed', () => {
    mockedActivity.mockReturnValue(activityState({ base: null, isLoading: true }) as any);
    const loading = renderHook(() => useWeekendCaloriesScreen());
    expect(loading.result.current.isLoading).toBe(true);

    mockedActivity.mockReturnValue(activityState({ failed: true }) as any);
    const failed = renderHook(() => useWeekendCaloriesScreen());
    expect(failed.result.current.failed).toBe(true);
  });

  it('retries the activity target and the floor lookup', async () => {
    const { result } = renderHook(() => useWeekendCaloriesScreen());
    await waitFor(() => expect(result.current.minimumCalories).toBe(1500));

    act(() => result.current.retry());
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('passes training days and lets the activity target replace them', () => {
    mockedObserved.mockImplementation((setting: any) =>
      setting.type === 'training_carb_days'
        ? ({ value: [0, 2], isLoading: false } as any)
        : ({ value: false, isLoading: false } as any)
    );
    const training = renderHook(() => useWeekendCaloriesScreen());
    expect(training.result.current.trainingDays).toEqual([0, 2]);

    mockedObserved.mockImplementation((setting: any) => {
      if (setting.type === 'training_carb_days') {
        return { value: [0, 2], isLoading: false } as any;
      }
      if (setting.type === 'activity_target') {
        return { value: true, isLoading: false } as any;
      }
      return { value: false, isLoading: false } as any;
    });
    const activity = renderHook(() => useWeekendCaloriesScreen());
    expect(activity.result.current.trainingDays).toEqual([]);
  });

  it('stays loading while training days load', () => {
    mockedObserved.mockImplementation((setting: any) => ({
      value: setting.type === 'training_carb_days' ? [] : false,
      isLoading: setting.type === 'training_carb_days',
    }));

    const { result } = renderHook(() => useWeekendCaloriesScreen());

    expect(result.current.isLoading).toBe(true);
  });
});
