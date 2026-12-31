import {
  type FeedPage,
  TrainingProfileRepository,
  type TrainingWorkout,
} from '@/database/repositories/TrainingProfileRepository';
import { useTableQuery } from '@/hooks/useTableQuery';

const RELOAD_DEBOUNCE_MS = 400;

const NO_WORKOUTS: TrainingWorkout[] = [];
const NO_REPS: ReadonlyMap<string, number> = new Map();
const NO_FEED: FeedPage = { items: [], hasMore: false };

export function useTrainingWorkouts(enabled = true) {
  return useTableQuery({
    tables: ['workout_logs'],
    load: () => TrainingProfileRepository.fetchWorkouts(),
    empty: NO_WORKOUTS,
    scope: 'useTrainingWorkouts',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}

export function useTrainingReps(startedFrom: number | null) {
  return useTableQuery<ReadonlyMap<string, number>>({
    tables: ['workout_logs', 'workout_log_sets'],
    load: () => TrainingProfileRepository.fetchReps(startedFrom ?? 0),
    empty: NO_REPS,
    scope: 'useTrainingReps',
    key: String(startedFrom),
    enabled: startedFrom !== null,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}

export function useTrainingFeed(limit: number, enabled = true) {
  return useTableQuery({
    tables: ['workout_logs', 'workout_log_exercises', 'workout_log_sets', 'exercises'],
    load: () => TrainingProfileRepository.fetchFeed(limit),
    empty: NO_FEED,
    scope: 'useTrainingFeed',
    key: String(limit),
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}
