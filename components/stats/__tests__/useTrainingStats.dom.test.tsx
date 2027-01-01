import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';

import { useTrainingStats } from '@/components/stats/useTrainingStats';
import { database } from '@/database/database-instance';
import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import type { TrainingStatsDataset } from '@/database/repositories/TrainingStatsRepository';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/database/repositories/TrainingStatsRepository', () => ({
  TrainingStatsRepository: { loadAll: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const loadAll = jest.mocked(TrainingStatsRepository.loadAll);
const { handleError } = jest.requireMock('@/utils/handleError');

const EMPTY: TrainingStatsDataset = { workouts: [], bodyWeightKg: 0 };
const LOADED: TrainingStatsDataset = {
  workouts: [{ id: 'w1', startedAt: 1, completedAt: 2, exercises: [] }],
  bodyWeightKg: 75,
};

function mockChanges() {
  const changes = new Subject<void>();
  const unsubscribe = jest.fn();
  jest.mocked(database.withChangesForTables).mockReturnValue({
    subscribe: (observer: () => void) => {
      const subscription = changes.subscribe(observer);
      return {
        unsubscribe: () => {
          unsubscribe();
          subscription.unsubscribe();
        },
      };
    },
  } as never);

  return { changes, unsubscribe };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockChanges();
});

describe('useTrainingStats', () => {
  it('reads once on mount and says it is loading until then', async () => {
    loadAll.mockResolvedValue(LOADED);
    const { result } = renderHook(() => useTrainingStats());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.failed).toBe(false);
    expect(result.current.data).toEqual(EMPTY);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual(LOADED);
    expect(result.current.failed).toBe(false);
    expect(loadAll).toHaveBeenCalledTimes(1);
    expect(jest.mocked(database.withChangesForTables)).toHaveBeenCalledWith(
      expect.arrayContaining([
        'workout_logs',
        'workout_log_sets',
        'exercise_muscles',
        'user_metrics',
      ])
    );
  });

  it('reports a failed read and recovers when retried', async () => {
    const failure = new Error('boom');
    loadAll.mockRejectedValueOnce(failure).mockResolvedValueOnce(LOADED);
    const { result } = renderHook(() => useTrainingStats());
    await waitFor(() => expect(result.current.failed).toBe(true));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(EMPTY);
    expect(handleError).toHaveBeenCalledWith(failure, 'useTrainingStats', { showSnackbar: false });

    act(() => result.current.retry());
    expect(result.current.isLoading).toBe(true);
    expect(result.current.failed).toBe(false);
    await waitFor(() => expect(result.current.data).toEqual(LOADED));
    expect(result.current.isLoading).toBe(false);
    expect(loadAll).toHaveBeenCalledTimes(2);
  });

  it('reads again when a watched table changes', async () => {
    const { changes } = mockChanges();
    loadAll.mockResolvedValueOnce(LOADED).mockResolvedValueOnce(EMPTY);
    const { result } = renderHook(() => useTrainingStats());
    await waitFor(() => expect(result.current.data).toEqual(LOADED));

    act(() => changes.next());
    await waitFor(() => expect(result.current.data).toEqual(EMPTY));
    expect(loadAll).toHaveBeenCalledTimes(2);
  });

  it('reads nothing while disabled', async () => {
    loadAll.mockResolvedValue(LOADED);
    const { result } = renderHook(() => useTrainingStats(false));

    expect(result.current).toEqual({
      data: EMPTY,
      isLoading: false,
      failed: false,
      retry: expect.any(Function),
    });
    expect(loadAll).not.toHaveBeenCalled();
    expect(database.withChangesForTables).not.toHaveBeenCalled();
  });
});
