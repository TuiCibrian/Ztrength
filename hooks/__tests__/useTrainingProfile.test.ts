/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { database } from '@/database/database-instance';
import { TrainingProfileRepository } from '@/database/repositories/TrainingProfileRepository';
import {
  useTrainingFeed,
  useTrainingReps,
  useTrainingWorkoutInMonth,
  useTrainingWorkouts,
} from '@/hooks/useTrainingProfile';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/database/repositories/TrainingProfileRepository', () => ({
  TrainingProfileRepository: {
    fetchWorkouts: jest.fn(),
    fetchFeed: jest.fn(),
    fetchReps: jest.fn(),
    hasFinishedWorkoutInWindow: jest.fn(),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const fetchWorkouts = jest.mocked(TrainingProfileRepository.fetchWorkouts);
const fetchFeed = jest.mocked(TrainingProfileRepository.fetchFeed);
const fetchReps = jest.mocked(TrainingProfileRepository.fetchReps);
const hasFinishedWorkoutInWindow = jest.mocked(
  TrainingProfileRepository.hasFinishedWorkoutInWindow
);
const { handleError } = jest.requireMock('@/utils/handleError');

const PROFILE_VOLUME_TABLES = [
  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'exercises',
  'user_metrics',
];

function mockChangesByTable() {
  const listeners = new Map<string, Set<() => void>>();
  jest.mocked(database.withChangesForTables).mockImplementation((tables) => {
    for (const table of tables) {
      if (!listeners.has(table)) {
        listeners.set(table, new Set());
      }
    }

    return {
      subscribe: (observer: () => void) => {
        const subscriptions = tables.map((table) => {
          const set = listeners.get(table)!;
          set.add(observer);
          return {
            unsubscribe: () => {
              set.delete(observer);
            },
          };
        });

        return {
          unsubscribe: () => {
            for (const subscription of subscriptions) {
              subscription.unsubscribe();
            }
          },
        };
      },
    } as never;
  });

  return {
    emit: (table: string) => {
      const set = listeners.get(table);
      if (!set || set.size === 0) {
        return false;
      }

      for (const listener of [...set]) {
        listener();
      }

      return true;
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  fetchWorkouts.mockResolvedValue([]);
  fetchFeed.mockResolvedValue({ items: [], hasMore: false });
  fetchReps.mockResolvedValue(new Map());
  hasFinishedWorkoutInWindow.mockResolvedValue(false);
});

describe('useTrainingProfile', () => {
  it('refreshes the mounted profile chart and workout list after metric, exercise and set changes', async () => {
    const changes = mockChangesByTable();
    renderHook(() => useTrainingWorkouts());
    await waitFor(() => expect(fetchWorkouts).toHaveBeenCalledTimes(1));

    for (const table of [
      'user_metrics',
      'exercises',
      'workout_log_sets',
      'workout_log_exercises',
      'workout_logs',
    ]) {
      const callsBefore = fetchWorkouts.mock.calls.length;
      expect(changes.emit(table)).toBe(true);
      await waitFor(() => expect(fetchWorkouts.mock.calls.length).toBe(callsBefore + 1));
    }

    expect(jest.mocked(database.withChangesForTables)).toHaveBeenCalledWith(
      expect.arrayContaining(PROFILE_VOLUME_TABLES)
    );
  });

  it('refreshes the mounted profile feed after metric, exercise and set changes', async () => {
    const changes = mockChangesByTable();
    renderHook(() => useTrainingFeed(5));
    await waitFor(() => expect(fetchFeed).toHaveBeenCalledWith(5));

    for (const table of [
      'user_metrics',
      'exercises',
      'workout_log_sets',
      'workout_log_exercises',
    ]) {
      const callsBefore = fetchFeed.mock.calls.length;
      expect(changes.emit(table)).toBe(true);
      await waitFor(() => expect(fetchFeed.mock.calls.length).toBe(callsBefore + 1));
    }

    expect(jest.mocked(database.withChangesForTables)).toHaveBeenCalledWith(
      expect.arrayContaining(PROFILE_VOLUME_TABLES)
    );
  });

  it('observes log exercises for the reps chart', async () => {
    mockChangesByTable();
    renderHook(() => useTrainingReps(1_700_000_000_000));
    await waitFor(() => expect(fetchReps).toHaveBeenCalledTimes(1));

    expect(jest.mocked(database.withChangesForTables)).toHaveBeenCalledWith(
      expect.arrayContaining(['workout_logs', 'workout_log_exercises', 'workout_log_sets'])
    );
  });

  it('does not load or watch while disabled and reloads the feed page size', async () => {
    mockChangesByTable();
    const disabled = renderHook(() => useTrainingWorkouts(false));
    await act(async () => undefined);
    expect(disabled.result.current).toEqual({
      data: [],
      isLoading: false,
      failed: false,
      retry: expect.any(Function),
    });
    expect(fetchWorkouts).not.toHaveBeenCalled();
    expect(database.withChangesForTables).not.toHaveBeenCalled();

    const { rerender } = renderHook(({ limit }) => useTrainingFeed(limit), {
      initialProps: { limit: 5 },
    });
    await waitFor(() => expect(fetchFeed).toHaveBeenLastCalledWith(5));
    rerender({ limit: 10 });
    await waitFor(() => expect(fetchFeed).toHaveBeenLastCalledWith(10));
  });

  it('checks a month window watching only workout logs and reloads for another month', async () => {
    const changes = mockChangesByTable();
    hasFinishedWorkoutInWindow.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const { result, rerender } = renderHook(({ month }) => useTrainingWorkoutInMonth(month), {
      initialProps: { month: new Date(2025, 11, 15).getTime() },
    });

    expect(result.current).toEqual({
      data: false,
      isLoading: true,
      failed: false,
      retry: expect.any(Function),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBe(true);
    expect(hasFinishedWorkoutInWindow).toHaveBeenCalledWith({
      start: new Date(2025, 11, 1).getTime(),
      endExclusive: new Date(2026, 0, 1).getTime(),
    });
    expect(database.withChangesForTables).toHaveBeenCalledWith(['workout_logs']);

    act(() => expect(changes.emit('workout_logs')).toBe(true));
    await waitFor(() => expect(result.current.data).toBe(false));

    hasFinishedWorkoutInWindow.mockResolvedValueOnce(true);
    rerender({ month: new Date(2026, 0, 15).getTime() });
    await waitFor(() =>
      expect(hasFinishedWorkoutInWindow).toHaveBeenLastCalledWith({
        start: new Date(2026, 0, 1).getTime(),
        endExclusive: new Date(2026, 1, 1).getTime(),
      })
    );
  });

  it('does not query a month while disabled and treats a failed read as empty', async () => {
    mockChangesByTable();
    hasFinishedWorkoutInWindow.mockResolvedValue(true);
    const disabled = renderHook(() =>
      useTrainingWorkoutInMonth(new Date(2025, 11, 15).getTime(), false)
    );
    await act(async () => undefined);
    expect(disabled.result.current).toEqual({
      data: false,
      isLoading: false,
      failed: false,
      retry: expect.any(Function),
    });
    expect(hasFinishedWorkoutInWindow).not.toHaveBeenCalled();
    expect(database.withChangesForTables).not.toHaveBeenCalled();

    const failure = new Error('boom');
    hasFinishedWorkoutInWindow.mockRejectedValueOnce(failure);
    const { result } = renderHook(() =>
      useTrainingWorkoutInMonth(new Date(2025, 11, 15).getTime())
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBe(false);
    expect(result.current.failed).toBe(true);
    expect(handleError).toHaveBeenCalledWith(failure, 'useTrainingWorkoutInMonth', {
      showSnackbar: false,
    });
  });
});
