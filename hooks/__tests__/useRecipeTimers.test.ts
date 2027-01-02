/**
 * @jest-environment jsdom
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react';

import { RECIPE_TIMERS_STORAGE_KEY, useRecipeTimers } from '@/hooks/useRecipeTimers';
import {
  cancelRecipeTimerNotification,
  scheduleRecipeTimerNotification,
} from '@/services/RecipeTimerNotificationService';
import { playRestBeat } from '@/utils/restTimerHaptics';
import { RECIPE_TIMER_FINISHED_TTL_MS } from '@/utils/recipeTimers';

const mockTimerSettings = {
  restTimerHaptics: true,
  restHapticStrength: 'standard' as 'standard' | 'strong',
};

jest.mock('react-native', () => ({
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockTimerSettings,
}));

jest.mock('@/services/RecipeTimerNotificationService', () => ({
  scheduleRecipeTimerNotification: jest.fn().mockResolvedValue(undefined),
  cancelRecipeTimerNotification: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/utils/restTimerHaptics', () => ({
  playRestBeat: jest.fn(),
}));

const notifications = {
  schedule: scheduleRecipeTimerNotification as jest.Mock,
  cancel: cancelRecipeTimerNotification as jest.Mock,
};
const haptic = playRestBeat as jest.Mock;

const options = { mealId: 'meal-1', recipeName: 'Curry', servings: 4 };

describe('useRecipeTimers', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-01-01T10:00:00Z'));
    jest.clearAllMocks();
    mockTimerSettings.restTimerHaptics = true;
    mockTimerSettings.restHapticStrength = 'standard';
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs several timers at once, each with its own alert, and counts by end time', async () => {
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.startTimer(0, 120));
    act(() => result.current.startTimer(1, 30));

    expect(result.current.runningTimers).toHaveLength(2);
    expect(notifications.schedule).toHaveBeenCalledTimes(2);
    const first = notifications.schedule.mock.calls[0][0];
    const second = notifications.schedule.mock.calls[1][0];
    expect(first).toMatchObject({
      mealId: 'meal-1',
      step: 1,
      servings: 4,
      recipeName: 'Curry',
      stepNumber: 1,
    });
    expect(second).toMatchObject({
      mealId: 'meal-1',
      step: 2,
      servings: 4,
      recipeName: 'Curry',
      stepNumber: 2,
    });
    expect(first.timerId).not.toBe(second.timerId);

    act(() => {
      jest.advanceTimersByTime(35_000);
    });
    expect(result.current.runningTimers).toHaveLength(1);
    expect(result.current.runningTimers[0].stepIndex).toBe(0);
    expect(result.current.finishedTimers).toHaveLength(1);
    expect(result.current.finishedTimers[0].stepIndex).toBe(1);

    act(() => {
      jest.advanceTimersByTime(90_000);
    });
    expect(result.current.runningTimers).toHaveLength(0);
    expect(result.current.finishedTimers).toHaveLength(2);
  });

  it('replaces the timer of the same step and cancels its alert', async () => {
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.startTimer(0, 120));
    const firstId = result.current.runningTimers[0].id;
    act(() => result.current.startTimer(0, 60));

    expect(result.current.runningTimers).toHaveLength(1);
    expect(result.current.runningTimers[0].id).not.toBe(firstId);
    expect(notifications.cancel).toHaveBeenCalledWith(firstId);
  });

  it('keeps running timers after leaving the screen and app', async () => {
    const first = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(first.result.current.loaded).toBe(true));

    act(() => first.result.current.startTimer(0, 300));
    const id = first.result.current.runningTimers[0].id;
    first.unmount();

    jest.setSystemTime(new Date('2027-01-01T10:01:40Z'));
    const second = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(second.result.current.loaded).toBe(true));

    expect(second.result.current.runningTimers).toHaveLength(1);
    expect(second.result.current.runningTimers[0].id).toBe(id);
    expect(await AsyncStorage.getItem(RECIPE_TIMERS_STORAGE_KEY)).toContain(id);

    act(() => second.result.current.stopTimer(id));
    expect(second.result.current.runningTimers).toEqual([]);
    expect(notifications.cancel).toHaveBeenCalledWith(id);
  });

  it('keeps a timer that ended while away as finished, without alerting again', async () => {
    await AsyncStorage.setItem(
      RECIPE_TIMERS_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'old',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 60,
          endAt: Date.now() - 1_000,
        },
      ])
    );
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.runningTimers).toEqual([]);
    expect(result.current.finishedTimers.map((timer) => timer.id)).toEqual(['old']);
    expect(haptic).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(RECIPE_TIMERS_STORAGE_KEY)).toContain('old');
  });

  it('drops finished timers older than an hour on load', async () => {
    await AsyncStorage.setItem(
      RECIPE_TIMERS_STORAGE_KEY,
      JSON.stringify([
        {
          id: 'too-old',
          mealId: 'meal-1',
          stepIndex: 0,
          durationSeconds: 60,
          endAt: Date.now() - RECIPE_TIMER_FINISHED_TTL_MS - 1,
        },
      ])
    );
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.finishedTimers).toEqual([]);
    expect(result.current.runningTimers).toEqual([]);
    await waitFor(async () =>
      expect(await AsyncStorage.getItem(RECIPE_TIMERS_STORAGE_KEY)).toBe('[]')
    );
  });

  it('keeps a timer when it reaches zero, alerts once and stays until dismissed or restarted', async () => {
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.startTimer(1, 5));
    const id = result.current.runningTimers[0].id;

    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(result.current.runningTimers).toEqual([]);
    expect(result.current.finishedTimers.map((timer) => timer.id)).toEqual([id]);
    expect(haptic).toHaveBeenCalledTimes(1);
    expect(haptic).toHaveBeenCalledWith('done', 'standard');
    expect(await AsyncStorage.getItem(RECIPE_TIMERS_STORAGE_KEY)).toContain(id);

    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(result.current.finishedTimers).toHaveLength(1);
    expect(haptic).toHaveBeenCalledTimes(1);

    act(() => result.current.stopTimer(id));
    expect(result.current.finishedTimers).toEqual([]);
    expect(notifications.cancel).toHaveBeenCalledWith(id);
  });

  it('uses the rest timer haptic strength and stays silent when that haptic rule is off', async () => {
    mockTimerSettings.restHapticStrength = 'strong';
    const first = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(first.result.current.loaded).toBe(true));

    act(() => first.result.current.startTimer(0, 5));
    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(haptic).toHaveBeenCalledWith('done', 'strong');
    first.unmount();

    jest.clearAllMocks();
    mockTimerSettings.restTimerHaptics = false;
    const second = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(second.result.current.loaded).toBe(true));

    act(() => second.result.current.startTimer(0, 5));
    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(haptic).not.toHaveBeenCalled();
  });

  it('schedules running timers when notification delivery comes back', async () => {
    const onNotificationAttempt = jest.fn();
    const { result, rerender } = renderHook(
      ({ available }: { available: boolean }) =>
        useRecipeTimers({
          ...options,
          notificationsAvailable: available,
          onNotificationAttempt,
        }),
      { initialProps: { available: false } }
    );
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.startTimer(0, 120));
    await act(async () => {});
    expect(notifications.schedule).toHaveBeenCalledTimes(1);
    expect(onNotificationAttempt).toHaveBeenCalledTimes(1);

    notifications.schedule.mockClear();
    rerender({ available: true });
    expect(notifications.schedule).toHaveBeenCalledTimes(1);
    expect(notifications.schedule).toHaveBeenCalledWith(
      expect.objectContaining({ mealId: 'meal-1', step: 1, servings: 4, recipeName: 'Curry' })
    );

    rerender({ available: true });
    expect(notifications.schedule).toHaveBeenCalledTimes(1);

    notifications.cancel.mockClear();
    rerender({ available: false });
    expect(notifications.cancel).toHaveBeenCalledWith(result.current.runningTimers[0].id);
  });

  it('starts a finished step again with a fresh timer', async () => {
    const { result } = renderHook(() => useRecipeTimers(options));
    await act(async () => {});
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.startTimer(0, 5));
    const firstId = result.current.runningTimers[0].id;
    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    expect(result.current.finishedTimers[0].id).toBe(firstId);

    act(() => result.current.startTimer(0, 5));
    expect(result.current.finishedTimers).toEqual([]);
    expect(result.current.runningTimers).toHaveLength(1);
    expect(result.current.runningTimers[0].id).not.toBe(firstId);
    expect(notifications.schedule).toHaveBeenCalledTimes(2);
  });
});
