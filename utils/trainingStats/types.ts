import type { ExerciseTrackingType } from '@/utils/exerciseTracking';
import type { WorkoutSetCompletionStatus } from '@/utils/workoutSetCompletion';

export type StatsSet = {
  id: string;
  logExerciseId?: string;
  exerciseId?: string;
  setOrder?: number | null;
  createdAt?: number | null;
  weight?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
  repsInReserve?: number | null;
  setType?: string | null;
  completionStatus?: WorkoutSetCompletionStatus | null;
};

export type StatsMuscleRole = {
  name: string;
  role: 'primary' | 'secondary';
};

export type StatsExercise = {
  id: string;
  name: string;
  trackingType?: ExerciseTrackingType | string | null;
  equipmentType?: string | null;
  muscles?: readonly StatsMuscleRole[];
};

export type StatsWorkoutExercise = {
  id: string;
  exerciseId: string;
  exerciseOrder?: number;
  exercise: StatsExercise;
  sets: readonly StatsSet[];
};

export type StatsWorkout = {
  id: string;
  name?: string;
  startedAt: number;
  completedAt?: number | null;
  pausedMs?: number | null;
  timezone?: string | null;
  type?: string | null;
  activity?: string | null;
  exercises: readonly StatsWorkoutExercise[];
};
