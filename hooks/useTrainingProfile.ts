import {
  type FeedPage,
  TrainingProfileRepository,
  type TrainingWorkout,
} from '@/database/repositories/TrainingProfileRepository';
import { useTableQuery } from '@/hooks/useTableQuery';
import { monthWindow } from '@/utils/trainingStats/monthReport';

const RELOAD_DEBOUNCE_MS = 400;

const NO_WORKOUTS: TrainingWorkout[] = [];
const NO_REPS: ReadonlyMap<string, number> = new Map();
const NO_FEED: FeedPage = { items: [], hasMore: false };

const VOLUME_TABLES = [
  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'exercises',
  'user_metrics',
  'exercise_user_settings',
];
const REPS_TABLES = ['workout_logs', 'workout_log_exercises', 'workout_log_sets'];
const WORKOUT_DAY_TABLES = ['workout_logs'];

export function useTrainingWorkouts(enabled = true) {
  return useTableQuery({
    tables: VOLUME_TABLES,
    load: () => TrainingProfileRepository.fetchWorkouts(),
    empty: NO_WORKOUTS,
    scope: 'useTrainingWorkouts',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}

export function useTrainingWorkoutInMonth(month: number, enabled = true) {
  const window = monthWindow(month);
  return useTableQuery<boolean>({
    tables: WORKOUT_DAY_TABLES,
    load: () => TrainingProfileRepository.hasFinishedWorkoutInWindow(window),
    empty: false,
    scope: 'useTrainingWorkoutInMonth',
    key: `${window.start}:${window.endExclusive}`,
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}

export function useTrainingReps(startedFrom: number | null) {
  return useTableQuery<ReadonlyMap<string, number>>({
    tables: REPS_TABLES,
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
    tables: VOLUME_TABLES,
    load: () => TrainingProfileRepository.fetchFeed(limit),
    empty: NO_FEED,
    scope: 'useTrainingFeed',
    key: String(limit),
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
  });
}
