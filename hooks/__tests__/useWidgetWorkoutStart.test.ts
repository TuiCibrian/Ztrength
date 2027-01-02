/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useWidgetWorkoutStart } from '@/hooks/useWidgetWorkoutStart';
import {
  clearPendingWidgetWorkoutStart,
  setPendingWidgetWorkoutStart,
} from '@/utils/widgetWorkoutStart';

const mockNavigate = jest.fn();
const mockShowSnackbar = jest.fn();
const mockWaitForDbReady = jest.fn();
const mockGetSetting = jest.fn();
const mockGetActiveWorkout = jest.fn();
const mockStartWorkoutFromTemplate = jest.fn();
const mockHandleError = jest.fn();
type MockLock = {
  pending: boolean;
  isLocked: (scope: string) => boolean;
};
let mockLock: MockLock | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useOptionalAppLock: () => mockLock,
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/database/dbReady', () => ({
  waitForDbReady: () => mockWaitForDbReady(),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: (...args: unknown[]) => mockGetSetting(...args) },
}));
jest.mock('@/database/services/WorkoutService', () => {
  class ActiveWorkoutExistsError extends Error {}
  return {
    ActiveWorkoutExistsError,
    WorkoutService: {
      getActiveWorkout: () => mockGetActiveWorkout(),
      startWorkoutFromTemplate: (...args: unknown[]) => mockStartWorkoutFromTemplate(...args),
    },
  };
});
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
  clearPendingWidgetWorkoutStart();
  mockLock = null;
  mockWaitForDbReady.mockResolvedValue(undefined);
  mockGetSetting.mockResolvedValue([]);
  mockGetActiveWorkout.mockResolvedValue(null);
  mockStartWorkoutFromTemplate.mockResolvedValue({ id: 'log-1' });
});

it('starts the tapped routine through the normal service and opens its session', async () => {
  setPendingWidgetWorkoutStart({ templateId: 't1', planId: 'plan-1' });
  renderHook(() => useWidgetWorkoutStart());

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log-1')
  );
  expect(mockStartWorkoutFromTemplate).toHaveBeenCalledWith('t1', 'plan-1');
  expect(mockShowSnackbar).not.toHaveBeenCalled();
});

it('opens the workout in progress instead of starting another', async () => {
  mockGetActiveWorkout.mockResolvedValue({ id: 'active-1' });
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  renderHook(() => useWidgetWorkoutStart());

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=active-1')
  );
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();
});

it('opens the active workout when one appears while the start is running', async () => {
  const { ActiveWorkoutExistsError } = jest.requireMock('@/database/services/WorkoutService') as {
    ActiveWorkoutExistsError: new () => Error;
  };
  mockGetActiveWorkout.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'active-2' });
  mockStartWorkoutFromTemplate.mockRejectedValueOnce(new ActiveWorkoutExistsError());
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  renderHook(() => useWidgetWorkoutStart());

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=active-2')
  );
  expect(mockShowSnackbar).not.toHaveBeenCalled();
});

it.each([['app'], ['workout']])('never starts a routine when the %s lock is on', async (scope) => {
  mockGetSetting.mockResolvedValue([scope]);
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  renderHook(() => useWidgetWorkoutStart());

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
  expect(mockGetActiveWorkout).not.toHaveBeenCalled();
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();
});

it('reports a failed start for a deleted routine and opens the library instead', async () => {
  mockStartWorkoutFromTemplate.mockRejectedValueOnce(
    new Error('Failed to start workout: Cannot start workout from a deleted template')
  );
  setPendingWidgetWorkoutStart({ templateId: 'deleted' });
  renderHook(() => useWidgetWorkoutStart());

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
  expect(mockHandleError).toHaveBeenCalledWith(expect.any(Error), 'widgets.startWorkout', {
    showSnackbar: false,
  });
  expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'errors.somethingWentWrong');
});

it('waits for the workout lock to unlock and then starts the promised routine', async () => {
  mockLock = { pending: false, isLocked: (scope) => scope === 'workout' };
  setPendingWidgetWorkoutStart({ templateId: 't1', planId: 'plan-1' });
  const { rerender } = renderHook(() => useWidgetWorkoutStart());

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockGetActiveWorkout).not.toHaveBeenCalled();
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();

  mockLock = { pending: false, isLocked: () => false };
  rerender();

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log-1')
  );
  expect(mockStartWorkoutFromTemplate).toHaveBeenCalledWith('t1', 'plan-1');
});

it('waits for the app lock without leaving the current route, then starts the routine', async () => {
  mockLock = { pending: false, isLocked: (scope) => scope === 'app' || scope === 'workout' };
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  const { rerender } = renderHook(() => useWidgetWorkoutStart());

  await waitFor(() => expect(mockWaitForDbReady).not.toHaveBeenCalled());
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();

  mockLock = { pending: false, isLocked: () => false };
  rerender();

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log-1')
  );
  expect(mockNavigate).not.toHaveBeenCalledWith('/app/workout/workouts');
  expect(mockStartWorkoutFromTemplate).toHaveBeenCalledWith('t1', undefined);
});

it('waits until lock settings are known and keeps a tapped routine pending', async () => {
  mockLock = { pending: true, isLocked: () => true };
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  const { rerender } = renderHook(() => useWidgetWorkoutStart());

  await Promise.resolve();
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();

  mockLock = { pending: false, isLocked: () => false };
  rerender();

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log-1')
  );
});

it('opens the active workout after unlocking instead of starting a new one', async () => {
  mockLock = { pending: false, isLocked: (scope) => scope === 'workout' };
  mockGetActiveWorkout.mockResolvedValue({ id: 'active-locked' });
  setPendingWidgetWorkoutStart({ templateId: 't1' });
  const { rerender } = renderHook(() => useWidgetWorkoutStart());

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workouts'));
  mockLock = { pending: false, isLocked: () => false };
  rerender();

  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith(
      '/app/workout/workout-session?workoutLogId=active-locked'
    )
  );
  expect(mockStartWorkoutFromTemplate).not.toHaveBeenCalled();
});

it('stops listening after unmount and handles requests that arrive later', async () => {
  const { unmount } = renderHook(() => useWidgetWorkoutStart());
  expect(mockNavigate).not.toHaveBeenCalled();

  act(() => setPendingWidgetWorkoutStart({ templateId: 't1' }));
  await waitFor(() =>
    expect(mockNavigate).toHaveBeenCalledWith('/app/workout/workout-session?workoutLogId=log-1')
  );
  expect(mockStartWorkoutFromTemplate).toHaveBeenCalledTimes(1);

  unmount();
  clearPendingWidgetWorkoutStart();
  setPendingWidgetWorkoutStart({ templateId: 't2' });
  expect(mockStartWorkoutFromTemplate).toHaveBeenCalledTimes(1);
});
