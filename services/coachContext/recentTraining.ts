import type { Units } from '@/constants/settings';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { historyReach } from '@/services/coachContext/sharedHistory';
import { attempt } from '@/utils/attempt';
import {
  formatRecentTraining,
  type RecentWorkout,
  type RecentWorkoutExercise,
} from '@/utils/coachContext/formatRecentTraining';
import type { Retriever } from '@/utils/coachContext/types';
import { compareTrackingSets } from '@/utils/exerciseTracking';
import { coachRules } from '@/utils/rules/coach';
import { shownVolumeKg, type ShownVolumeSet } from '@/utils/trainingStats/volume';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { workoutDurationMs } from '@/utils/workoutDuration';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

const MS_PER_MINUTE = 60 * 1000;

async function readWorkout(
  workoutLogId: string,
  units: Units,
  bodyWeightKg: number,
  countBothExerciseIds: ReadonlySet<string>
): Promise<RecentWorkout | null> {
  const details = await WorkoutService.getWorkoutWithDetails(workoutLogId);
  const { workoutLog, sets, exercises, logExercises } = details;
  const names = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const exerciseByLogExercise = new Map(
    logExercises.map((logExercise) => [logExercise.id, exerciseById.get(logExercise.exerciseId)])
  );
  const working = sets.filter(isWorkingSet);
  const volumeSets: ShownVolumeSet[] = working.map((set) => {
    const exercise = exerciseByLogExercise.get(set.logExerciseId);
    return {
      exerciseId: set.exerciseId ?? exercise?.id ?? '',
      equipmentType: set.equipmentType ?? exercise?.equipmentType ?? null,
      trackingType: set.trackingType ?? exercise?.trackingType ?? null,
      weight: set.weight,
      reps: set.reps,
      durationS: set.durationS,
      distanceM: set.distanceM,
      setType: set.setType,
      completionStatus: set.completionStatus,
    };
  });
  const volumeKg = shownVolumeKg(volumeSets, { bodyWeightKg, countBothExerciseIds });
  const exerciseLines: RecentWorkoutExercise[] = logExercises.map((logExercise) => {
    const own = working.filter((set) => set.logExerciseId === logExercise.id);
    const exercise = exercises.find((item) => item.id === logExercise.exerciseId);
    const trackingType = exercise?.trackingType ?? null;
    const trackingExercise = { trackingType, equipmentType: exercise?.equipmentType };
    const top = own.reduce<(typeof own)[number] | null>(
      (best, set) =>
        best === null || compareTrackingSets(trackingExercise, set, best) > 0 ? set : best,
      null
    );

    return {
      name: names.get(logExercise.exerciseId) ?? '',
      loaded: top !== null && top.weight > 0,
      topSet:
        top === null
          ? null
          : {
              weight: kgToDisplay(top.weight, units),
              reps: top.reps,
              durationS: top.durationS,
              distanceM: top.distanceM,
              trackingType,
            },
    };
  });

  return {
    day: new Date(workoutLog.startedAt),
    name: workoutLog.workoutName,
    durationMinutes:
      workoutLog.completedAt == null
        ? null
        : Math.round(workoutDurationMs(workoutLog) / MS_PER_MINUTE),
    volume: kgToDisplay(volumeKg, units),
    exercises: exerciseLines.filter((exercise) => exercise.name !== ''),
  };
}

export const retrieveRecentTraining: Retriever = async (request) => {
  const { recentTrainingLong, recentTrainingShort } = coachRules.retrieval;
  const reach = await historyReach(request, 'workout');
  if (reach.kind === 'none') {
    return null;
  }

  const logs = await WorkoutService.getWorkoutHistory(undefined, recentTrainingLong);
  const inReach = logs.filter(
    (log) => reach.kind === 'all' || log.startedAt >= reach.earliest.getTime()
  );
  if (inReach.length === 0) {
    return null;
  }

  const ordered = [...inReach].sort((a, b) => b.startedAt - a.startedAt);
  const [bodyWeightKg, countBothExerciseIds] = await Promise.all([
    UserMetricService.getUserBodyWeightKgForVolume().catch(() => 0),
    ExerciseUserSettingsService.getCountBothExerciseIds().catch(() => new Set<string>()),
  ]);
  const workouts = await Promise.all(
    ordered.map((log) =>
      attempt(
        'recentTraining.workout',
        () => readWorkout(log.id, request.units, bodyWeightKg, countBothExerciseIds),
        null
      )
    )
  );

  const kept = workouts.filter((workout): workout is RecentWorkout => workout !== null);
  const text = formatRecentTraining({
    unit: getWeightUnit(request.units),
    workouts: kept,
    shortCount: recentTrainingShort,
  });

  return text
    ? {
        ...text,
        sources: {
          short: {
            kind: 'recentWorkouts',
            count: Math.min(recentTrainingShort, kept.length),
          },
          long: { kind: 'recentWorkouts', count: kept.length },
        },
      }
    : null;
};
