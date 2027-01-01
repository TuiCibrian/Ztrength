/**
 * @jest-environment jsdom
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react';

import { useWorkTimer } from '@/hooks/useWorkTimer';
import { NotificationService } from '@/services/NotificationService';
import { playRestBeat } from '@/utils/restTimerHaptics';

jest.mock('react-native', () => ({
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    scheduleWorkTimerNotification: jest.fn().mockResolvedValue(undefined),
    cancelWorkTimerNotification: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/utils/restTimerHaptics', () => ({ playRestBeat: jest.fn() }));

const notifications = NotificationService as jest.Mocked<typeof NotificationService>;

describe('useWorkTimer', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  const setup = (onFinish: () => boolean = () => false, hapticsEnabled = true) =>
    renderHook(() => useWorkTimer({ hapticsEnabled, hapticStrength: 'standard', onFinish }));

  it('stays out of the way until opened, then lets the length be set', () => {
    const { result } = setup();
    expect(result.current.mode).toBe('closed');
    act(() => result.current.open());
    expect(result.current.mode).toBe('ready');
    expect(result.current.seconds).toBe(30);
    act(() => result.current.adjust(1));
    act(() => result.current.adjust(1));
    expect(result.current.seconds).toBe(40);
    act(() => result.current.adjust(-1));
    expect(result.current.seconds).toBe(35);
  });

  it('counts down, schedules its alert, and finishes exactly once at zero', () => {
    const onFinish = jest.fn(() => false);
    const { result } = setup(onFinish);
    act(() => result.current.open());
    act(() => result.current.start());
    expect(result.current.mode).toBe('running');
    expect(notifications.scheduleWorkTimerNotification).toHaveBeenCalledWith(30);

    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    expect(result.current.remaining).toBe(20);
    expect(onFinish).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(20_000);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(result.current.mode).toBe('ready');
    expect(result.current.remaining).toBe(30);
    expect(notifications.cancelWorkTimerNotification).toHaveBeenCalled();
  });

  it('ticks through the last seconds and buzzes at zero, only when haptics are on', () => {
    const { result } = setup();
    act(() => result.current.open());
    act(() => result.current.start());
    act(() => {
      jest.advanceTimersByTime(30_000);
    });
    const beats = jest.mocked(playRestBeat).mock.calls.map(([beat]) => beat);
    expect(beats).toEqual(['tick', 'tick', 'tick', 'done']);
  });

  it('is silent with haptics off', () => {
    const { result } = setup(() => false, false);
    act(() => result.current.open());
    act(() => result.current.start());
    act(() => {
      jest.advanceTimersByTime(30_000);
    });
    expect(playRestBeat).not.toHaveBeenCalled();
  });

  it('does not call finish, and cancels its alert, when stopped early', () => {
    const onFinish = jest.fn(() => false);
    const { result } = setup(onFinish);
    act(() => result.current.open());
    act(() => result.current.start());
    act(() => {
      jest.advanceTimersByTime(5_000);
    });
    act(() => result.current.stop());
    expect(result.current.mode).toBe('ready');
    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(onFinish).not.toHaveBeenCalled();
    expect(notifications.cancelWorkTimerNotification).toHaveBeenCalled();
  });

  it('cancels a running countdown when closed', () => {
    const { result } = setup();
    act(() => result.current.open());
    act(() => result.current.start());
    act(() => result.current.close());
    expect(result.current.mode).toBe('closed');
    expect(notifications.cancelWorkTimerNotification).toHaveBeenCalled();
  });

  it('cancels a running countdown when unmounted so the alert does not linger after workout ends', () => {
    const { result, unmount } = setup();
    act(() => result.current.open());
    act(() => result.current.start());
    notifications.cancelWorkTimerNotification.mockClear();

    unmount();

    expect(notifications.cancelWorkTimerNotification).toHaveBeenCalledTimes(1);
  });

  it('does not cancel the work timer notification on unmount when idle', () => {
    const { unmount } = setup();

    unmount();

    expect(notifications.cancelWorkTimerNotification).not.toHaveBeenCalled();
  });

  describe('pause', () => {
    const setupPaused = (initialPaused = false, onFinish: () => boolean = () => false) =>
      renderHook(
        ({ paused }: { paused: boolean }) =>
          useWorkTimer({
            hapticsEnabled: true,
            hapticStrength: 'standard',
            onFinish,
            paused,
            workoutLogId: 'log',
          }),
        { initialProps: { paused: initialPaused } }
      );

    it('freezes a running timer, cancels its notification, and continues with what was left', () => {
      const onFinish = jest.fn(() => false);
      const { result, rerender } = setupPaused(false, onFinish);
      act(() => result.current.open());
      act(() => result.current.start());
      act(() => {
        jest.advanceTimersByTime(10_000);
      });
      expect(result.current.remaining).toBe(20);

      notifications.cancelWorkTimerNotification.mockClear();
      rerender({ paused: true });

      expect(result.current.remaining).toBe(20);
      expect(notifications.cancelWorkTimerNotification).toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(30_000);
      });
      expect(result.current.remaining).toBe(20);
      expect(onFinish).not.toHaveBeenCalled();

      rerender({ paused: false });
      expect(result.current.remaining).toBe(20);
      expect(notifications.scheduleWorkTimerNotification).toHaveBeenLastCalledWith(20);

      act(() => {
        jest.advanceTimersByTime(5_000);
      });
      expect(result.current.remaining).toBe(15);
    });

    it('starts already frozen while the workout is paused', () => {
      const { result } = setupPaused(true);
      act(() => result.current.open());
      act(() => result.current.start());

      expect(result.current.mode).toBe('running');
      expect(result.current.remaining).toBe(30);
      expect(notifications.scheduleWorkTimerNotification).not.toHaveBeenCalled();
      act(() => {
        jest.advanceTimersByTime(10_000);
      });
      expect(result.current.remaining).toBe(30);
    });

    it('restores a frozen timer after the app is closed and reopened while paused', async () => {
      const first = setupPaused(false);
      act(() => first.result.current.open());
      act(() => first.result.current.start());
      act(() => {
        jest.advanceTimersByTime(10_000);
      });
      first.rerender({ paused: true });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(await AsyncStorage.getItem('workout_work_timer_log')).toContain(
        '"remainingSeconds":20'
      );
      first.unmount();

      const second = setupPaused(true);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(second.result.current.mode).toBe('running');
      expect(second.result.current.remaining).toBe(20);

      second.rerender({ paused: false });
      expect(second.result.current.remaining).toBe(20);
      expect(notifications.scheduleWorkTimerNotification).toHaveBeenLastCalledWith(20);
      second.unmount();
    });
  });

  describe('rest handoff', () => {
    const runOut = (onFinish: () => boolean) => {
      const hook = setup(onFinish);
      act(() => hook.result.current.open());
      act(() => hook.result.current.start());
      act(() => {
        jest.advanceTimersByTime(30_000);
      });
      return hook.result;
    };

    it('remembers a rest it started, so logging the set does not start a second one', () => {
      const result = runOut(() => true);
      expect(result.current.consumeRestHandoff(true)).toBe(true);
    });

    it('covers one set only: the mark is cleared once read', () => {
      const result = runOut(() => true);
      result.current.consumeRestHandoff(true);
      expect(result.current.consumeRestHandoff(true)).toBe(false);
    });

    it('does not suppress the rest after a set once that rest has ended', () => {
      const result = runOut(() => true);
      expect(result.current.consumeRestHandoff(false)).toBe(false);
    });

    it('does not claim a rest it did not start', () => {
      const result = runOut(() => false);
      expect(result.current.consumeRestHandoff(true)).toBe(false);
    });
  });

  it('starts a timed set for the duration it asks for', () => {
    const { result } = setup();

    act(() => result.current.start(90));

    expect(result.current.mode).toBe('running');
    expect(result.current.seconds).toBe(90);
    expect(result.current.remaining).toBe(90);
    expect(notifications.scheduleWorkTimerNotification).toHaveBeenCalledWith(90);
  });
});
