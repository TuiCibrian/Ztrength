import {
  countBothVolumeMultiplier,
  liveVolumeKg,
  parseExerciseTrackingType,
  type TrackingContext,
  type TrackingExercise,
  type TrackingValues,
} from '@/utils/exerciseTracking';
import {
  isWorkingSet,
  type WorkoutSetCompletionState,
  type WorkoutSetTypeState,
} from '@/utils/workoutSetCompletion';

import type { StatsSet, StatsWorkout } from './types';

export type ShownVolumeSet = TrackingExercise &
  TrackingValues &
  WorkoutSetCompletionState &
  WorkoutSetTypeState & {
    exerciseId?: string;
    logExerciseId?: string;
  };

export function shownVolumeKg(
  sets: readonly ShownVolumeSet[],
  context: TrackingContext = {}
): number {
  let total = 0;
  for (const set of sets) {
    if (!isWorkingSet(set)) {
      continue;
    }

    const countBoth =
      set.exerciseId !== undefined && context.countBothExerciseIds?.has(set.exerciseId) === true;
    total += liveVolumeKg(set, set, context) * countBothVolumeMultiplier(set, countBoth);
  }

  return total;
}

export function enrichSetsWithExercise(
  exercise: TrackingExercise,
  sets: readonly StatsSet[]
): ShownVolumeSet[] {
  return sets.map((set) => ({
    ...set,
    exerciseId: set.exerciseId ?? exercise.id,
    equipmentType: exercise.equipmentType,
    trackingType: exercise.trackingType,
  }));
}

export function shownExerciseVolumeKg(
  exercise: TrackingExercise,
  sets: readonly StatsSet[],
  context: TrackingContext = {}
): number {
  return shownVolumeKg(enrichSetsWithExercise(exercise, sets), context);
}

export function shownWorkoutVolumeKg(
  workout: Pick<StatsWorkout, 'exercises'>,
  context: TrackingContext = {}
): number {
  let total = 0;
  for (const block of workout.exercises) {
    total += shownExerciseVolumeKg(
      { ...block.exercise, id: block.exercise.id ?? block.exerciseId },
      block.sets,
      context
    );
  }

  return total;
}

export type VolumeLogLike = { id: string };

export type VolumeLogExerciseLike = {
  id: string;
  workoutLogId: string;
  exerciseId: string;
};

export type VolumeExerciseLike = {
  id: string;
  trackingType?: string | null;
  equipmentType?: string | null;
};

export type VolumeSetLike = StatsSet & {
  logExerciseId: string;
};

export function shownVolumeByWorkoutId({
  logs,
  logExercises,
  sets,
  exercises,
  context = {},
}: {
  logs: readonly VolumeLogLike[];
  logExercises: readonly VolumeLogExerciseLike[];
  sets: readonly VolumeSetLike[];
  exercises: readonly VolumeExerciseLike[];
  context?: TrackingContext;
}): Map<string, number> {
  const logExerciseById = new Map(logExercises.map((row) => [row.id, row]));
  const exerciseById = new Map(exercises.map((row) => [row.id, row]));
  const setsByLog = new Map<string, ShownVolumeSet[]>();
  for (const log of logs) {
    setsByLog.set(log.id, []);
  }

  for (const set of sets) {
    const logExercise = logExerciseById.get(set.logExerciseId);
    if (!logExercise) {
      continue;
    }

    const bucket = setsByLog.get(logExercise.workoutLogId);
    if (!bucket) {
      continue;
    }

    const exercise = exerciseById.get(logExercise.exerciseId);
    bucket.push({
      ...set,
      exerciseId: logExercise.exerciseId,
      equipmentType: exercise?.equipmentType ?? null,
      trackingType: parseExerciseTrackingType(exercise?.trackingType),
    });
  }

  const volumeByLog = new Map<string, number>();
  for (const log of logs) {
    volumeByLog.set(log.id, shownVolumeKg(setsByLog.get(log.id) ?? [], context));
  }

  return volumeByLog;
}
