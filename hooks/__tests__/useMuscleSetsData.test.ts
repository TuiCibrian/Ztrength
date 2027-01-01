/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Subject } from 'rxjs';

import { database } from '@/database/database-instance';
import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import { useMuscleSetsData } from '@/hooks/useMuscleSetsData';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/database/repositories/TrainingStatsRepository', () => ({
  TrainingStatsRepository: { loadAll: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const loadAll = jest.mocked(TrainingStatsRepository.loadAll);
const { handleError } = jest.requireMock('@/utils/handleError');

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

const dataset = {
  workouts: [],
  bodyWeightKg: 74,
};

describe('useMuscleSetsData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads the stored workouts once and watches the tables it reads', async () => {
    mockChanges();
    loadAll.mockResolvedValue(dataset);

    const { result } = renderHook(() => useMuscleSetsData());

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual(dataset);
    expect(result.current.hasError).toBe(false);
    expect(loadAll).toHaveBeenCalledTimes(1);
    expect(database.withChangesForTables).toHaveBeenCalledWith(
      expect.arrayContaining([
        'workout_logs',
        'workout_log_exercises',
        'workout_log_sets',
        'exercises',
        'exercise_muscles',
        'muscles',
      ])
    );
  });

  it('reads again when a watched table changes', async () => {
    const { changes } = mockChanges();
    const second = { workouts: [], bodyWeightKg: 80 };
    loadAll.mockResolvedValueOnce(dataset).mockResolvedValueOnce(second);

    const { result } = renderHook(() => useMuscleSetsData());
    await waitFor(() => expect(result.current.data).toEqual(dataset));

    act(() => changes.next());

    await waitFor(() => expect(result.current.data).toEqual(second));
    expect(loadAll).toHaveBeenCalledTimes(2);
  });

  it('reports a failed read and lets the person try again', async () => {
    mockChanges();
    const failure = new Error('db failed');
    loadAll.mockRejectedValueOnce(failure).mockResolvedValueOnce(dataset);

    const { result } = renderHook(() => useMuscleSetsData());
    await waitFor(() => expect(result.current.hasError).toBe(true));
    expect(result.current.data).toEqual({ workouts: [], bodyWeightKg: 0 });
    expect(handleError).toHaveBeenCalledWith(failure, 'useMuscleSetsData', {
      showSnackbar: false,
    });

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.data).toEqual(dataset));
    expect(result.current.hasError).toBe(false);
    expect(loadAll).toHaveBeenCalledTimes(2);
  });

  it('reads nothing and watches nothing while off', async () => {
    mockChanges();

    const { result } = renderHook(() => useMuscleSetsData(false));
    await act(async () => undefined);

    expect(result.current).toEqual({
      data: { workouts: [], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: expect.any(Function),
    });
    expect(loadAll).not.toHaveBeenCalled();
    expect(database.withChangesForTables).not.toHaveBeenCalled();
  });
});
