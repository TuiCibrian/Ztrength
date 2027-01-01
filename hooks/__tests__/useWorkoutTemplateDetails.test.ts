/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';
import { BehaviorSubject, of } from 'rxjs';

import { database } from '@/database';
import { useWorkoutTemplateDetails } from '@/hooks/useWorkoutTemplateDetails';

jest.mock('@/database', () => ({
  database: {
    get: jest.fn(),
  },
}));

describe('useWorkoutTemplateDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('observes and carries duration and distance targets and refreshes while open', async () => {
    const templateSet = {
      id: 'ts-1',
      templateExerciseId: 'te-1',
      targetReps: 0,
      targetWeight: 0,
      targetDurationS: 90,
      targetDistanceM: 500,
      restTimeAfter: 60,
      setOrder: 1,
      setType: 'normal',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: undefined,
    };
    const sets$ = new BehaviorSubject<any[]>([templateSet]);
    const observedColumns: string[] = [];

    (database.get as jest.Mock).mockImplementation((table: string) => {
      if (table === 'workout_templates') {
        return { query: () => ({ observe: () => of([{ id: 'tpl-1', name: 'Core' }]) }) };
      }

      if (table === 'workout_template_exercises') {
        return { query: () => ({ observe: () => of([{ id: 'te-1', exerciseId: 'ex-1' }]) }) };
      }

      if (table === 'workout_template_sets') {
        return {
          query: () => ({
            observeWithColumns: (columns: string[]) => {
              observedColumns.push(...columns);
              return sets$.asObservable();
            },
          }),
        };
      }

      return {
        query: () => ({
          observe: () => of([{ id: 'ex-1', name: 'Row', trackingType: 'distance_duration' }]),
        }),
      };
    });

    const { result } = renderHook(() => useWorkoutTemplateDetails('tpl-1'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(observedColumns).toEqual(
      expect.arrayContaining(['target_duration_s', 'target_distance_m'])
    );
    expect(result.current.templateSets[0]).toMatchObject({
      id: 'ts-1',
      exerciseId: 'ex-1',
      targetDurationS: 90,
      targetDistanceM: 500,
    });

    sets$.next([{ ...templateSet, targetDurationS: 120, targetDistanceM: 800 }]);
    await waitFor(() => {
      expect(result.current.templateSets[0]).toMatchObject({
        targetDurationS: 120,
        targetDistanceM: 800,
      });
    });
  });
});
