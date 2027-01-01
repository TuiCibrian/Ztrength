import { Q } from '@nozbe/watermelondb';

import type Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { calculationProfile } from '@/utils/calculationProfile';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import {
  effectiveLoadKg,
  isTimeOrDistanceTrackingType,
  resolvedTrackingType,
} from '@/utils/exerciseTracking';
import {
  bestEstimated1RmKg,
  gradeStrength,
  STRENGTH_LEVEL_WINDOW_DAYS,
  type StrengthGrade,
  type StrengthSetInput,
} from '@/utils/strengthLevel';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

export interface ExerciseStrengthGrade {
  exerciseId: string;
  exerciseName: string;
  estimated1RmKg: number;
  grade: StrengthGrade;
}

export interface StrengthGradeState {
  grades: Map<string, ExerciseStrengthGrade>;
  performedWithoutWeighIn: boolean;
}

export const EMPTY_STRENGTH_STATE: StrengthGradeState = {
  grades: new Map(),
  performedWithoutWeighIn: false,
};

export class StrengthLevelRepository {
  static async fetchGradeState(
    exerciseIds: readonly string[],
    now: number
  ): Promise<StrengthGradeState> {
    const wanted = new Set(exerciseIds);
    if (wanted.size === 0) {
      return EMPTY_STRENGTH_STATE;
    }

    const { logExercises, sets } = await fetchCompletedSetHistory({
      startedFrom: now - STRENGTH_LEVEL_WINDOW_DAYS * MS_PER_SOLAR_DAY,
      startedTo: now,
      exerciseIds: wanted,
    });
    const exerciseByLogExercise = new Map(
      logExercises.map((logExercise) => [logExercise.id, logExercise.exerciseId])
    );
    const exercises = await fetchByIds<Exercise>(
      'exercises',
      'id',
      [...wanted],
      Q.where('deleted_at', Q.eq(null))
    );
    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

    const setsByExercise = new Map<string, WorkoutLogSetInput[]>();
    for (const set of sets) {
      const exerciseId = exerciseByLogExercise.get(set.logExerciseId);
      const exercise = exerciseId ? exerciseById.get(exerciseId) : undefined;
      if (!exerciseId || !exercise || !isWorkingSet(set)) {
        continue;
      }

      const resolved = resolvedTrackingType(exercise.trackingType, set);
      if (resolved !== null && isTimeOrDistanceTrackingType(resolved)) {
        continue;
      }

      const list = setsByExercise.get(exerciseId) ?? [];
      list.push({
        weight: set.weight,
        reps: set.reps,
        repsInReserve: set.repsInReserve,
        rirRecorded: set.rirRecorded === true,
        durationS: set.durationS,
        distanceM: set.distanceM,
      });
      setsByExercise.set(exerciseId, list);
    }

    if (setsByExercise.size === 0) {
      return EMPTY_STRENGTH_STATE;
    }

    const [bodyWeightKg, user] = await Promise.all([
      UserMetricService.getLatestWeightKg(),
      UserService.getCurrentUser(),
    ]);
    if (bodyWeightKg === null) {
      return { grades: new Map(), performedWithoutWeighIn: true };
    }

    const gender = calculationProfile(user).gender;
    const grades = new Map<string, ExerciseStrengthGrade>();
    for (const exercise of exercises) {
      const rawSets = setsByExercise.get(exercise.id) ?? [];
      const inputs: StrengthSetInput[] = rawSets.map((set) => {
        const resolved = resolvedTrackingType(exercise.trackingType, set);
        return {
          weightKg:
            resolved === null
              ? set.weight
              : effectiveLoadKg(
                  { equipmentType: exercise.equipmentType, trackingType: exercise.trackingType },
                  set,
                  { bodyWeightKg }
                ).loadKg,
          reps: set.reps,
          repsInReserve: set.repsInReserve,
          rirRecorded: set.rirRecorded,
          isWorkingSet: true,
        };
      });
      const estimated1RmKg = bestEstimated1RmKg(inputs);
      if (estimated1RmKg === null) {
        continue;
      }

      const grade = gradeStrength({
        estimated1RmKg,
        bodyWeightKg,
        loadMultiplier: exercise.loadMultiplier,
        gender,
        muscleGroup: exercise.muscleGroup,
      });
      if (grade) {
        grades.set(exercise.id, {
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          estimated1RmKg,
          grade,
        });
      }
    }

    return { grades, performedWithoutWeighIn: false };
  }
}

type WorkoutLogSetInput = {
  weight: number;
  reps: number;
  repsInReserve: number;
  rirRecorded: boolean;
  durationS?: number;
  distanceM?: number;
};
