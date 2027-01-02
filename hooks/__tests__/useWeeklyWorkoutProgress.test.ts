/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';

import { database } from '@/database';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useWeeklyWorkoutProgress } from '@/hooks/useWeeklyWorkoutProgress';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    eq: jest.fn((value: unknown) => ({ op: 'eq', value })),
    notEq: jest.fn((value: unknown) => ({ op: 'notEq', value })),
    where: jest.fn((field: string, condition: unknown) => ({ condition, field })),
  },
}));

jest.mock('@/database', () => ({
  database: { get: jest.fn() },
}));

jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getConsistencyGoals: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWeeklyStrengthWorkoutCount: jest.fn() },
}));

jest.mock('@/hooks/useWeekStart', () => ({
  useWeekStart: () => mockWeekStartsOn,
}));

jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));

let mockWeekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 1;
const { Q } = jest.requireMock('@nozbe/watermelondb');
const mockGetCount = WorkoutService.getWeeklyStrengthWorkoutCount as jest.Mock;
const mockGetGoals = ExerciseGoalService.getConsistencyGoals as jest.Mock;
const mockHandleError = handleError as jest.Mock;

function mockTables() {
  const subjects: Record<string, Subject<unknown[]>> = {
    exercise_goals: new Subject(),
    workout_logs: new Subject(),
  };
  const unsubscribe = jest.fn();
  const queryArgs: Record<string, unknown[]> = {};

  (database.get as jest.Mock).mockImplementation((table: string) => ({
    query: jest.fn((...args: unknown[]) => {
      queryArgs[table] = args;
      return {
        observe: () => ({
          subscribe: (observer: any) => {
            const sub = subjects[table].subscribe(observer);
            return {
              unsubscribe: () => {
                unsubscribe();
                sub.unsubscribe();
              },
            };
          },
        }),
      };
    }),
  }));

  return { queryArgs, subjects, unsubscribe };
}

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

const DATE = new Date(2026, 5, 15, 12, 0);

describe('useWeeklyWorkoutProgress', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockWeekStartsOn = 1;
    mockGetCount.mockResolvedValue(3);
    mockGetGoals.mockResolvedValue([
      {
        targetSessionsPerWeek: 4,
        createdAt: new Date(2026, 0, 1).getTime(),
        effectiveUntil: null,
      },
    ]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('loads this week of local start days and the goal in force for the week', async () => {
    mockTables();

    const { result } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.workoutsThisWeek).toBe(3);
    expect(result.current.weeklyGoal).toBe(4);
    expect((mockGetCount.mock.calls[0][0] as Date).getTime()).toBe(localDayStartMs(DATE));
    expect(mockGetCount.mock.calls[0][1]).toBe(1);
  });

  it('uses the saved week start and the goal that was in force this week', async () => {
    mockTables();
    mockWeekStartsOn = 0;
    mockGetGoals.mockResolvedValue([
      {
        targetSessionsPerWeek: 5,
        createdAt: new Date(2026, 5, 1, 10).getTime(),
        effectiveUntil: new Date(2026, 5, 15, 10).getTime(),
      },
      {
        targetSessionsPerWeek: 2,
        createdAt: new Date(2026, 5, 15, 10).getTime(),
        effectiveUntil: null,
      },
    ]);

    const { result } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetCount.mock.calls[0][1]).toBe(0);
    expect(result.current.weeklyGoal).toBe(2);
  });

  it('reports a null weekly goal when no consistency goal is active', async () => {
    mockTables();
    mockGetGoals.mockResolvedValue([]);

    const { result } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.weeklyGoal).toBeNull();
  });

  it('watches only completed, non-deleted workout logs', () => {
    const { queryArgs } = mockTables();

    renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));

    expect(queryArgs.workout_logs).toEqual([
      { condition: { op: 'notEq', value: null }, field: 'completed_at' },
      { condition: { op: 'eq', value: null }, field: 'deleted_at' },
    ]);
    expect(Q.where).toHaveBeenCalledWith('goal_type', 'consistency');
  });

  it('collapses a burst of table emissions into a single reload after the debounce window', async () => {
    const { subjects } = mockTables();

    const { result } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockGetCount).toHaveBeenCalledTimes(1);

    act(() => {
      subjects.workout_logs.next([]);
      subjects.workout_logs.next([]);
      subjects.exercise_goals.next([]);
    });

    act(() => jest.advanceTimersByTime(249));
    expect(mockGetCount).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(1));
    await flush();
    expect(mockGetCount).toHaveBeenCalledTimes(2);
  });

  it('neither queries nor subscribes while the card is hidden', async () => {
    mockTables();

    renderHook(() => useWeeklyWorkoutProgress({ date: DATE, visible: false }));

    act(() => jest.advanceTimersByTime(500));
    await flush();

    expect(mockGetCount).not.toHaveBeenCalled();
    expect(database.get).not.toHaveBeenCalled();
  });

  it('stops loading and reports the failure when the read throws', async () => {
    mockTables();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('query failed');
    mockGetCount.mockRejectedValue(error);

    const { result } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockHandleError).toHaveBeenCalledWith(error, 'useWeeklyWorkoutProgress.loadProgress');
    expect(result.current.workoutsThisWeek).toBe(0);
    consoleError.mockRestore();
  });

  it('tears down both observers on unmount', async () => {
    const { unsubscribe } = mockTables();

    const { result, unmount } = renderHook(() => useWeeklyWorkoutProgress({ date: DATE }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(2);
  });

  it('does not re-run loads in a loop when called with no date argument', async () => {
    mockTables();

    const { result } = renderHook(() => useWeeklyWorkoutProgress());

    for (let i = 0; i < 5; i++) {
      act(() => jest.advanceTimersByTime(1));
      await flush();
    }

    expect(result.current.isLoading).toBe(false);
    expect(mockGetCount).toHaveBeenCalledTimes(1);
    expect(database.get).toHaveBeenCalledTimes(2);
  });
});
