import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react';

import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutSessionService } from '@/database/services/WorkoutSessionService';
import { useWorkoutSessionController } from '@/hooks/useWorkoutSessionController';
import { NotificationService } from '@/services/NotificationService';
import {
  clearRestTimerEndAt,
  getRestTimerEndAt,
  setRestTimerEndAt,
} from '@/utils/activeWorkoutStorage';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async () => 'inline'),
    set: jest.fn(async () => {}),
  },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    completeWorkout: jest.fn(async () => {}),
    isWorkoutCompleted: jest.fn(async () => false),
    deleteWorkoutLog: jest.fn(async () => {}),
    pauseWorkout: jest.fn(async (_id: string, at: number) => ({ pausedAt: at })),
    resumeWorkout: jest.fn(async () => ({})),
  },
}));
jest.mock('@/database/services/WorkoutSessionService', () => ({
  WorkoutSessionService: { saveSet: jest.fn(async () => {}) },
}));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    scheduleRestTimerNotification: jest.fn(async () => {}),
    cancelRestTimerNotification: jest.fn(async () => {}),
    setRestCueVisible: jest.fn(),
  },
}));
jest.mock('@/database/services/WorkoutProgressionService', () => ({
  WorkoutProgressionService: { revertStartAdjustment: jest.fn(async () => 1) },
}));
jest.mock('@/utils/activeWorkoutStorage', () => ({
  getRestTimerEndAt: jest.fn(async () => null),
  setRestTimerEndAt: jest.fn(async () => {}),
  clearRestTimerEndAt: jest.fn(async () => {}),
  clearActiveWorkoutLogId: jest.fn(async () => {}),
}));
jest.mock('@/utils/feedbackHaptics');

const set = {
  id: 's1',
  weight: 60,
  reps: 10,
  completionStatus: 'planned',
  restTimeAfter: 60,
} as any;
const options = { autoRest: true, defaultRest: 90, refresh: jest.fn(async () => {}) };

let now = 1_000_000;
const frozenKey = 'workout_rest_frozen_log';

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.mocked(WorkoutService.pauseWorkout).mockImplementation(
    async (_id, at) =>
      ({
        pausedAt: at,
      }) as any
  );
  jest.mocked(WorkoutService.resumeWorkout).mockResolvedValue({} as any);
});

afterEach(() => jest.restoreAllMocks());

async function readyController(opts = options) {
  const hook = renderHook(() => useWorkoutSessionController('log', [set], opts));
  await waitFor(() => expect(hook.result.current.busy).toBe(false));
  return hook;
}

it('pauses once and freezes a running rest timer with its notification cancelled', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.startRest(60));
  now += 10_000;

  await act(() => hook.result.current.pause());

  expect(WorkoutService.pauseWorkout).toHaveBeenCalledTimes(1);
  expect(WorkoutService.pauseWorkout).toHaveBeenCalledWith('log', now);
  expect(hook.result.current.paused).toBe(true);
  expect(hook.result.current.pausedAt).toBe(now);
  expect(hook.result.current.restSeconds).toBe(50);
  expect(clearRestTimerEndAt).toHaveBeenCalled();
  expect(NotificationService.cancelRestTimerNotification).toHaveBeenCalled();
  expect(JSON.parse((await AsyncStorage.getItem(frozenKey))!)).toEqual({
    remainingSeconds: 50,
    totalSeconds: 60,
  });

  now += 30_000;
  await act(() => hook.result.current.pause());
  expect(WorkoutService.pauseWorkout).toHaveBeenCalledTimes(1);
  expect(hook.result.current.pausedAt).toBe(1_010_000);
  expect(hook.result.current.restSeconds).toBe(50);
  hook.unmount();
});

it('resuming continues a frozen rest timer with what was left and schedules its notification', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.startRest(60));
  now += 10_000;
  await act(() => hook.result.current.pause());
  now += 30_000;

  await act(() => hook.result.current.resume());

  expect(WorkoutService.resumeWorkout).toHaveBeenCalledWith('log', now);
  expect(hook.result.current.paused).toBe(false);
  expect(hook.result.current.pausedMs).toBe(30_000);
  expect(hook.result.current.restSeconds).toBe(50);
  expect(setRestTimerEndAt).toHaveBeenCalledWith('log', 1_040_000 + 50_000);
  expect(NotificationService.scheduleRestTimerNotification).toHaveBeenLastCalledWith(50, 'log');
  expect(await AsyncStorage.getItem(frozenKey)).toBeNull();

  now += 5_000;
  await act(() => hook.result.current.adjustRest(0));
  expect(hook.result.current.restSeconds).toBe(45);

  await act(() => hook.result.current.resume());
  expect(WorkoutService.resumeWorkout).toHaveBeenCalledTimes(1);
  hook.unmount();
});

it('finishing a set while paused resumes first, then saves the set', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.pause());
  jest.clearAllMocks();

  await act(() =>
    hook.result.current.complete('s1', { weight: 60, reps: 10 }, { autoRest: false })
  );

  expect(WorkoutService.resumeWorkout).toHaveBeenCalledTimes(1);
  expect(WorkoutSessionService.saveSet).toHaveBeenCalledWith('log', 's1', 'performed', {
    weight: 60,
    reps: 10,
  });
  expect(jest.mocked(WorkoutService.resumeWorkout).mock.invocationCallOrder[0]).toBeLessThan(
    jest.mocked(WorkoutSessionService.saveSet).mock.invocationCallOrder[0]
  );
  expect(hook.result.current.paused).toBe(false);
  hook.unmount();
});

it('keeps a frozen rest timer across a controller restart while paused', async () => {
  const first = await readyController();
  await act(() => first.result.current.startRest(60));
  now += 10_000;
  await act(() => first.result.current.pause());
  const pausedAt = first.result.current.pausedAt!;
  first.unmount();
  jest.mocked(getRestTimerEndAt).mockResolvedValueOnce(null);

  const second = await readyController({ ...options, pausedAt, pausedMs: 0 });

  expect(second.result.current.paused).toBe(true);
  expect(second.result.current.restSeconds).toBe(50);
  expect(NotificationService.scheduleRestTimerNotification).not.toHaveBeenCalledWith(50, 'log');
  second.unmount();
});

it('freezes a restored active rest timer at the pause time when reopening paused', async () => {
  jest.mocked(getRestTimerEndAt).mockResolvedValueOnce(1_060_000);
  const hook = await readyController({ ...options, pausedAt: 1_010_000, pausedMs: 0 });

  expect(hook.result.current.paused).toBe(true);
  expect(hook.result.current.restSeconds).toBe(50);
  expect(JSON.parse((await AsyncStorage.getItem(frozenKey))!)).toEqual({
    remainingSeconds: 50,
    totalSeconds: 50,
  });
  expect(clearRestTimerEndAt).toHaveBeenCalled();
  hook.unmount();
});

it('finishing while paused completes the workout and clears the frozen rest', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.startRest(60));
  now += 10_000;
  await act(() => hook.result.current.pause());

  await act(() => hook.result.current.finish());

  expect(WorkoutService.completeWorkout).toHaveBeenCalledWith('log');
  expect(await AsyncStorage.getItem(frozenKey)).toBeNull();
  expect(clearRestTimerEndAt).toHaveBeenCalled();
  hook.unmount();
});

it('adjusts a frozen rest timer while paused without scheduling a notification', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.startRest(60));
  now += 10_000;
  await act(() => hook.result.current.pause());
  jest.mocked(NotificationService.scheduleRestTimerNotification).mockClear();

  await act(() => hook.result.current.adjustRest(15));

  expect(hook.result.current.restSeconds).toBe(65);
  expect(JSON.parse((await AsyncStorage.getItem(frozenKey))!)).toEqual({
    remainingSeconds: 65,
    totalSeconds: 75,
  });
  expect(NotificationService.scheduleRestTimerNotification).not.toHaveBeenCalled();
  hook.unmount();
});

it('starts a rest while paused by resuming first', async () => {
  const hook = await readyController();
  await act(() => hook.result.current.pause());
  jest.clearAllMocks();

  await act(() => hook.result.current.startRest(30));

  expect(WorkoutService.resumeWorkout).toHaveBeenCalledTimes(1);
  expect(hook.result.current.paused).toBe(false);
  expect(NotificationService.scheduleRestTimerNotification).toHaveBeenCalledWith(30, 'log');
  expect(WorkoutProgressionService.revertStartAdjustment).not.toHaveBeenCalled();
  hook.unmount();
});
