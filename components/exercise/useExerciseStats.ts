import { useCallback, useEffect, useState } from 'react';

import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useKeyedState } from '@/hooks/useKeyedState';
import { type ExerciseStats, exerciseStats } from '@/utils/trainingStats/exercise';
import type { StatsExercise } from '@/utils/trainingStats/types';

export type ExerciseStatsSource = {
  id?: string | null;
  name?: string | null;
  trackingType?: string | null;
  equipmentType?: string | null;
};

export type ExerciseStatsLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      stats: ExerciseStats;
      workoutNames: Readonly<Record<string, string>>;
      avgFrequency: { value: number; unit: string };
    };

export function useExerciseStats(exercise: ExerciseStatsSource | null, enabled: boolean) {
  const [reloadKey, setReloadKey] = useState(0);
  const { countBothExerciseIds } = useExerciseUserSettings();
  const countBothKey = [...(countBothExerciseIds ?? [])].sort().join('|');
  const exerciseId = exercise?.id ?? null;
  const exerciseKey = exercise
    ? [
        exercise.id,
        exercise.name ?? '',
        exercise.trackingType ?? '',
        exercise.equipmentType ?? '',
      ].join('|')
    : null;
  const [state, setState] = useKeyedState<ExerciseStatsLoadState>(
    () => (enabled && exerciseId ? { status: 'loading' } : { status: 'idle' }),
    [enabled, exerciseId, exerciseKey, reloadKey, countBothKey]
  );

  useEffect(() => {
    if (!enabled || !exercise || !exerciseId || !exerciseKey) {
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        const [dataset, avgFrequency] = await Promise.all([
          TrainingStatsRepository.loadForExercise(exerciseId),
          WorkoutAnalytics.getAverageFrequencyPerWeek(exerciseId),
        ]);
        if (cancelled) {
          return;
        }

        const fallback: StatsExercise = {
          id: exerciseId,
          name: exercise.name ?? '',
          trackingType: exercise.trackingType ?? null,
          equipmentType: exercise.equipmentType ?? null,
          muscles: [],
        };
        const stats = exerciseStats({
          exercise: dataset.exercise ?? fallback,
          workouts: dataset.workouts,
          context: {
            bodyWeightKg: dataset.bodyWeightKg,
            countBothExerciseIds: dataset.countBothExerciseIds,
          },
        });
        const workoutNames: Record<string, string> = {};
        for (const workout of dataset.workouts) {
          if (workout.name) {
            workoutNames[workout.id] = workout.name;
          }
        }

        setState({ status: 'ready', stats, workoutNames, avgFrequency });
      } catch {
        if (!cancelled) {
          setState({ status: 'error' });
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, exercise, exerciseId, exerciseKey, reloadKey, setState, countBothKey]);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  return { state, retry };
}
