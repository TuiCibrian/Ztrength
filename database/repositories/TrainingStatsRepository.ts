import { Q } from '@nozbe/watermelondb';

import type Exercise from '@/database/models/Exercise';
import type ExerciseMuscle from '@/database/models/ExerciseMuscle';
import type Muscle from '@/database/models/Muscle';
import { MUSCLE_GROUP_MUSCLES } from '@/database/models/muscleGroupMuscles';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { parseExerciseTrackingType } from '@/utils/exerciseTracking';
import type { ConsistencyGoalPeriod } from '@/utils/trainingProfile';
import type {
  StatsExercise,
  StatsMuscleRole,
  StatsSet,
  StatsWorkout,
  StatsWorkoutExercise,
} from '@/utils/trainingStats/types';
import {
  shownVolumeByWorkoutId,
  type VolumeExerciseLike,
  type VolumeLogExerciseLike,
  type VolumeSetLike,
} from '@/utils/trainingStats/volume';

export type TrainingStatsDataset = {
  workouts: StatsWorkout[];
  bodyWeightKg: number;
  countBothExerciseIds?: ReadonlySet<string>;
  consistencyGoals?: readonly ConsistencyGoalPeriod[];
};

export type ExerciseTrainingStatsDataset = TrainingStatsDataset & {
  exercise: StatsExercise | null;
};

function toStatsSet(set: WorkoutLogSet): StatsSet {
  return {
    id: set.id,
    logExerciseId: set.logExerciseId,
    setOrder: set.setOrder ?? 0,
    createdAt: set.createdAt ?? 0,
    weight: typeof set.weight === 'number' ? set.weight : null,
    reps: typeof set.reps === 'number' ? set.reps : null,
    durationS: typeof set.durationS === 'number' ? set.durationS : null,
    distanceM: typeof set.distanceM === 'number' ? set.distanceM : null,
    repsInReserve: typeof set.repsInReserve === 'number' ? set.repsInReserve : null,
    setType: set.setType ?? 'normal',
    completionStatus: set.completionStatus ?? null,
  };
}

function toVolumeSet(set: WorkoutLogSet): VolumeSetLike {
  return {
    ...toStatsSet(set),
    logExerciseId: set.logExerciseId,
  };
}

function toStatsExercise(exercise: Exercise, muscles: readonly StatsMuscleRole[]): StatsExercise {
  return {
    id: exercise.id,
    name: exercise.name ?? '',
    trackingType: parseExerciseTrackingType(exercise.trackingType),
    equipmentType: exercise.equipmentType ?? null,
    muscles,
  };
}

function fallbackMusclesFor(exercise: Exercise): StatsMuscleRole[] {
  const names = MUSCLE_GROUP_MUSCLES[exercise.muscleGroup] ?? [];
  return names.map((name) => ({ name, role: 'primary' as const }));
}

function musclesForExercise(
  exercise: Exercise,
  linked: ReadonlyMap<string, StatsMuscleRole[]>
): StatsMuscleRole[] {
  return linked.get(exercise.id) ?? fallbackMusclesFor(exercise);
}

function fallbackExercise(exerciseId: string): StatsExercise {
  return {
    id: exerciseId,
    name: exerciseId,
    trackingType: null,
    equipmentType: null,
    muscles: [],
  };
}

async function loadMusclesByExerciseId(
  exerciseIds: readonly string[]
): Promise<Map<string, StatsMuscleRole[]>> {
  const uniqueIds = [...new Set(exerciseIds)];
  const result = new Map<string, StatsMuscleRole[]>();
  if (uniqueIds.length === 0) {
    return result;
  }

  const links = await fetchByIds<ExerciseMuscle>(
    'exercise_muscles',
    'exercise_id',
    uniqueIds,
    Q.where('deleted_at', Q.eq(null))
  );
  const muscles = await fetchMapByIds<Muscle>(
    'muscles',
    'id',
    links.map((link) => link.muscleId),
    Q.where('deleted_at', Q.eq(null))
  );

  for (const link of links) {
    const list = result.get(link.exerciseId) ?? [];
    result.set(link.exerciseId, list);
    const muscle = muscles.get(link.muscleId);
    if (!muscle) {
      continue;
    }

    list.push({
      name: muscle.name,
      role: link.role === 'secondary' ? 'secondary' : 'primary',
    });
  }

  return result;
}

function buildStatsWorkouts({
  logs,
  logExercises,
  sets,
  exerciseById,
}: {
  logs: readonly WorkoutLog[];
  logExercises: readonly WorkoutLogExercise[];
  sets: readonly WorkoutLogSet[];
  exerciseById: ReadonlyMap<string, StatsExercise>;
}): StatsWorkout[] {
  const sortedLogExercises = [...logExercises].sort(
    (a, b) =>
      (a.exerciseOrder ?? 0) - (b.exerciseOrder ?? 0) ||
      (a.createdAt ?? 0) - (b.createdAt ?? 0) ||
      a.id.localeCompare(b.id)
  );
  const logExercisesByLog = new Map<string, WorkoutLogExercise[]>();
  for (const logExercise of sortedLogExercises) {
    const list = logExercisesByLog.get(logExercise.workoutLogId) ?? [];
    list.push(logExercise);
    logExercisesByLog.set(logExercise.workoutLogId, list);
  }

  const sortedSets = [...sets].sort(
    (a, b) =>
      (a.setOrder ?? 0) - (b.setOrder ?? 0) ||
      (a.createdAt ?? 0) - (b.createdAt ?? 0) ||
      a.id.localeCompare(b.id)
  );
  const setsByLogExercise = new Map<string, StatsSet[]>();
  for (const set of sortedSets) {
    const list = setsByLogExercise.get(set.logExerciseId) ?? [];
    list.push(toStatsSet(set));
    setsByLogExercise.set(set.logExerciseId, list);
  }

  return logs.map((log) => {
    const exercises: StatsWorkoutExercise[] = (logExercisesByLog.get(log.id) ?? []).map(
      (logExercise) => ({
        id: logExercise.id,
        exerciseId: logExercise.exerciseId,
        exerciseOrder: logExercise.exerciseOrder ?? 0,
        exercise:
          exerciseById.get(logExercise.exerciseId) ?? fallbackExercise(logExercise.exerciseId),
        sets: setsByLogExercise.get(logExercise.id) ?? [],
      })
    );

    return {
      id: log.id,
      name: log.workoutName ?? '',
      startedAt: log.startedAt ?? 0,
      completedAt: log.completedAt ?? null,
      pausedMs: log.pausedMs ?? null,
      timezone: log.timezone ?? null,
      type: log.type ?? null,
      activity: log.activity ?? null,
      exercises,
    };
  });
}

export class TrainingStatsRepository {
  static async loadAll(): Promise<TrainingStatsDataset> {
    const history = await fetchCompletedSetHistory();
    const exerciseIds = [...new Set(history.logExercises.map((row) => row.exerciseId))];
    const [musclesByExerciseId, bodyWeightKg, countBothExerciseIds, consistencyGoals] =
      await Promise.all([
        loadMusclesByExerciseId(exerciseIds),
        UserMetricService.getUserBodyWeightKgForVolume(),
        ExerciseUserSettingsService.getCountBothExerciseIds(),
        ExerciseGoalService.getConsistencyGoals(),
      ]);
    const exerciseById = new Map(
      (history.exercises ?? []).map((exercise) => [
        exercise.id,
        toStatsExercise(exercise, musclesForExercise(exercise, musclesByExerciseId)),
      ])
    );

    return {
      workouts: buildStatsWorkouts({
        logs: history.logs,
        logExercises: history.logExercises,
        sets: history.sets,
        exerciseById,
      }),
      bodyWeightKg,
      countBothExerciseIds,
      consistencyGoals,
    };
  }

  static async loadForExercise(exerciseId: string): Promise<ExerciseTrainingStatsDataset> {
    const history = await fetchCompletedSetHistory({
      exerciseIds: new Set([exerciseId]),
    });
    const logIdsWithExercise = new Set(history.logExercises.map((row) => row.workoutLogId));
    const logs = history.logs.filter((log) => logIdsWithExercise.has(log.id));
    const rows = [...(history.exercises ?? [])];
    if (!rows.some((exercise) => exercise.id === exerciseId)) {
      rows.push(...(await fetchByIds<Exercise>('exercises', 'id', [exerciseId])));
    }

    const [musclesByExerciseId, bodyWeightKg, countBothExerciseIds] = await Promise.all([
      loadMusclesByExerciseId([exerciseId]),
      UserMetricService.getUserBodyWeightKgForVolume(),
      ExerciseUserSettingsService.getCountBothExerciseIds(),
    ]);
    const exerciseById = new Map(
      rows.map((exercise) => [
        exercise.id,
        toStatsExercise(
          exercise,
          exercise.id === exerciseId ? musclesForExercise(exercise, musclesByExerciseId) : []
        ),
      ])
    );

    return {
      workouts: buildStatsWorkouts({
        logs,
        logExercises: history.logExercises,
        sets: history.sets,
        exerciseById,
      }),
      bodyWeightKg,
      countBothExerciseIds,
      exercise: exerciseById.get(exerciseId) ?? null,
    };
  }

  static async fetchShownVolumesForLogs(
    logs: readonly { id: string }[],
    bodyWeightKg?: number,
    countBothExerciseIds?: ReadonlySet<string>
  ): Promise<Map<string, number>> {
    if (logs.length === 0) {
      return new Map();
    }

    const logIds = [...new Set(logs.map((log) => log.id))];
    const logExercises = await fetchByIds<WorkoutLogExercise>(
      'workout_log_exercises',
      'workout_log_id',
      logIds,
      Q.where('deleted_at', Q.eq(null))
    );
    const sets = await fetchByIds<WorkoutLogSet>(
      'workout_log_sets',
      'log_exercise_id',
      logExercises.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const exerciseIds = [...new Set(logExercises.map((row) => row.exerciseId))];
    const [exercises, resolvedBodyWeight, resolvedCountBoth] = await Promise.all([
      fetchByIds<Exercise>('exercises', 'id', exerciseIds),
      bodyWeightKg !== undefined
        ? Promise.resolve(bodyWeightKg)
        : UserMetricService.getUserBodyWeightKgForVolume(),
      countBothExerciseIds !== undefined
        ? Promise.resolve(countBothExerciseIds)
        : ExerciseUserSettingsService.getCountBothExerciseIds(),
    ]);

    return shownVolumeByWorkoutId({
      logs,
      logExercises: logExercises.map((row): VolumeLogExerciseLike => ({
        id: row.id,
        workoutLogId: row.workoutLogId,
        exerciseId: row.exerciseId,
      })),
      sets: sets.map(toVolumeSet),
      exercises: exercises.map((exercise): VolumeExerciseLike => ({
        id: exercise.id,
        trackingType: parseExerciseTrackingType(exercise.trackingType),
        equipmentType: exercise.equipmentType ?? null,
      })),
      context: { bodyWeightKg: resolvedBodyWeight, countBothExerciseIds: resolvedCountBoth },
    });
  }

  static async fetchShownVolumeForLog(
    workoutLogId: string,
    bodyWeightKg?: number
  ): Promise<number> {
    const volumes = await this.fetchShownVolumesForLogs([{ id: workoutLogId }], bodyWeightKg);
    return volumes.get(workoutLogId) ?? 0;
  }
}
