/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { BehaviorSubject, of, throwError } from 'rxjs';

import { sessionTotals } from '@/components/workout/session/sessionModel';
import { database } from '@/database';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useWorkoutSessionState } from '@/hooks/useWorkoutSessionState';
import { enrichSetsWithExerciseTracking } from '@/utils/exerciseTracking';
import { handleError } from '@/utils/handleError';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database', () => ({
  database: {
    get: jest.fn(),
  },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    buildEnrichedSetsFromRecords: jest.fn(),
  },
}));

jest.mock('@/utils/workoutSupersetOrder', () => ({
  getEffectiveOrder: jest.fn((sets) => sets),
  getFirstUnloggedInEffectiveOrder: jest.fn(),
  getNextSetInEffectiveOrder: jest.fn(),
}));

const mockObserve = (data: any) => ({
  observe: () => of(data),
  observeWithColumns: () => of(data),
});

describe('useWorkoutSessionState', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes the current set exactly as stored, without recomputing its targets', async () => {
    const mockSets = [
      {
        id: 'set-1',
        exerciseId: 'ex-1',
        logExerciseId: 'le-1',
        weight: 12,
        reps: 11,
        completionStatus: 'performed',
        repsInReserve: 0,
        setOrder: 1,
      },
      {
        id: 'set-2',
        exerciseId: 'ex-1',
        logExerciseId: 'le-1',
        weight: 18,
        reps: 14,
        completionStatus: 'planned',
        repsInReserve: 2,
        setOrder: 2,
        adjustment: { cause: 'target_rir', field: 'reps', from: 14, to: 9 },
      },
    ];
    (WorkoutService.buildEnrichedSetsFromRecords as jest.Mock).mockReturnValue(mockSets);
    const workoutUtils = require('@/utils/workoutSupersetOrder');
    workoutUtils.getFirstUnloggedInEffectiveOrder.mockReturnValue(mockSets[1]);
    workoutUtils.getEffectiveOrder.mockReturnValue(mockSets);
    (database.get as jest.Mock).mockImplementation((table) => {
      if (table === 'workout_logs') {
        return { query: () => mockObserve([{ id: 'log-1' }]) };
      }
      if (table === 'workout_log_exercises') {
        return { query: () => mockObserve([{ id: 'le-1', exerciseId: 'ex-1' }]) };
      }
      if (table === 'workout_log_sets') {
        return { query: () => ({ observeWithColumns: () => of(mockSets) }) };
      }
      return { query: () => mockObserve([{ id: 'ex-1', equipmentType: 'dumbbell' }]) };
    });

    const { result } = renderHook(() => useWorkoutSessionState('log-1'));
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.currentSet?.id).toBe('set-2');
    expect(result.current.currentSet?.weight).toBe(18);
    expect(result.current.currentSet?.reps).toBe(14);
    expect(result.current.currentSet?.adjustment).toMatchObject({ cause: 'target_rir' });
    expect(result.current.previousSet).toMatchObject({ weight: 12, reps: 11 });
  });

  it('reports a failed load, and a retry subscribes again and clears the error', async () => {
    (WorkoutService.buildEnrichedSetsFromRecords as jest.Mock).mockReturnValue([]);
    const failure = new Error('broken row');
    let broken = true;
    const observable = (data: any) => (broken ? throwError(() => failure) : of(data));
    (database.get as jest.Mock).mockImplementation((table) => ({
      query: () => ({
        observe: () => observable(table === 'workout_logs' ? [{ id: 'log-1' }] : []),
        observeWithColumns: () => observable([]),
      }),
    }));

    const { result } = renderHook(() => useWorkoutSessionState('log-1'));
    await waitFor(() => expect(result.current.error).toBe('broken row'));
    expect(handleError).toHaveBeenCalledWith(failure, 'useWorkoutSessionState.observe', {
      showSnackbar: false,
    });

    broken = false;
    act(() => result.current.retry());

    await waitFor(() => expect(result.current.workoutLog).toEqual({ id: 'log-1' }));
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('enriches every emission with the exercise tracking and observes typed set columns', async () => {
    const log$ = new BehaviorSubject<any[]>([{ id: 'log-1' }]);
    const logExercises$ = new BehaviorSubject<any[]>([{ id: 'le-1', exerciseId: 'ex-1' }]);
    const sets$ = new BehaviorSubject<any[]>([
      {
        id: 'set-1',
        logExerciseId: 'le-1',
        weight: 10,
        reps: 8,
        completionStatus: 'performed',
        setOrder: 1,
      },
    ]);
    const exercises$ = new BehaviorSubject<any[]>([
      { id: 'ex-1', equipmentType: 'bodyweight', trackingType: 'bodyweight_weighted' },
    ]);
    const setColumns: string[][] = [];
    const exerciseColumns: string[][] = [];
    (WorkoutService.buildEnrichedSetsFromRecords as jest.Mock).mockImplementation(
      (leMap: any[], rawSets: any[], exercises: any[]) => {
        const byId = new Map(leMap.map((le) => [le.id, le.exerciseId]));
        return enrichSetsWithExerciseTracking(
          rawSets.map((set) => ({
            ...set,
            isSkipped: set.completionStatus === 'skipped',
            exerciseId: byId.get(set.logExerciseId) ?? '',
          })),
          exercises ?? []
        );
      }
    );
    (database.get as jest.Mock).mockImplementation((table) => {
      if (table === 'workout_logs') {
        return { query: () => ({ observe: () => log$.asObservable() }) };
      }

      if (table === 'workout_log_exercises') {
        return {
          query: () => ({ observeWithColumns: () => logExercises$.asObservable() }),
        };
      }

      if (table === 'workout_log_sets') {
        return {
          query: () => ({
            observeWithColumns: (columns: string[]) => {
              setColumns.push(columns);
              return sets$.asObservable();
            },
          }),
        };
      }

      return {
        query: () => ({
          observeWithColumns: (columns: string[]) => {
            exerciseColumns.push(columns);
            return exercises$.asObservable();
          },
        }),
      };
    });

    const { result } = renderHook(() => useWorkoutSessionState('log-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(setColumns[0]).toEqual(expect.arrayContaining(['duration_s', 'distance_m']));
    expect(exerciseColumns[0]).toEqual(expect.arrayContaining(['tracking_type', 'equipment_type']));
    expect(result.current.sets[0]).toMatchObject({
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
    });
    expect(sessionTotals(result.current.sets, { bodyWeightKg: 80 })).toEqual({
      workingSets: 1,
      volumeKg: 90 * 8,
    });

    await act(async () => {
      exercises$.next([{ id: 'ex-1', equipmentType: 'bodyweight', trackingType: null }]);
    });
    await waitFor(() =>
      expect(result.current.sets[0]).toMatchObject({
        trackingType: null,
        equipmentType: 'bodyweight',
      })
    );
    expect(sessionTotals(result.current.sets, { bodyWeightKg: 80 })).toEqual({
      workingSets: 1,
      volumeKg: 10 * 8,
    });

    await act(async () => {
      exercises$.next([{ id: 'ex-1', equipmentType: 'cardio', trackingType: 'duration' }]);
      sets$.next([
        {
          id: 'set-1',
          logExerciseId: 'le-1',
          weight: 0,
          reps: 0,
          durationS: 90,
          completionStatus: 'performed',
          setOrder: 1,
        },
      ]);
    });
    await waitFor(() =>
      expect(result.current.sets[0]).toMatchObject({
        trackingType: 'duration',
        equipmentType: 'cardio',
        durationS: 90,
      })
    );
    expect(sessionTotals(result.current.sets, { bodyWeightKg: 80 })).toEqual({
      workingSets: 1,
      volumeKg: 0,
    });
  });
});
