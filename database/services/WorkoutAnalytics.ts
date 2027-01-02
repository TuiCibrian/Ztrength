import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import {
  toPerformedWorkoutLogSetSnapshots,
  type WorkoutLogSetSnapshot,
} from '@/database/workoutLogSetSnapshot';
import {
  localCalendarWeekIndexSince,
  localDayKeyPlusCalendarDaysFromNow,
  MS_PER_SOLAR_DAY,
} from '@/utils/calendarDate';
import {
  detectExerciseRecords,
  type PersonalRecord,
  type RecordKind,
  type RecordSetInput,
} from '@/utils/exerciseRecords';
import {
  effectiveLoadKg,
  isTimeOrDistanceTrackingType,
  parseExerciseTrackingType,
  resolvedTrackingType,
} from '@/utils/exerciseTracking';
import { calculateTracked1RM, calculateTrackedSetVolume } from '@/utils/workoutCalculator';
import { WARMUP_SET_TYPE } from '@/utils/workoutSetCompletion';

import { ExerciseUserSettingsService } from './ExerciseUserSettingsService';
import { SettingsService } from './SettingsService';
import { UserMetricService } from './UserMetricService';

export type { PersonalRecord, RecordKind };

type EnrichedSet = WorkoutLogSetSnapshot & {
  exerciseId: string;
  workoutLogId: string;
  workoutStartedAt?: number;
};

export interface ProgressiveOverloadDataPoint {
  date: number;
  weight: number;
  reps: number;
  volume: number;
  estimated1RM: number;
}

export interface MuscleGroupVolume {
  muscleGroup: string;
  totalVolume: number;
  exerciseCount: number;
}

const COMPLETED_LIVE_WORKOUT_CLAUSES: Q.Clause[] = [
  Q.where('completed_at', Q.notEq(null)),
  Q.where('deleted_at', Q.eq(null)),
];

function fetchPerformedWorkingSets(
  logExerciseIds: string[],
  ...extraClauses: Q.Clause[]
): Promise<WorkoutLogSet[]> {
  return fetchByIds<WorkoutLogSet>(
    'workout_log_sets',
    'log_exercise_id',
    logExerciseIds,
    Q.where('completion_status', 'performed'),
    Q.where('set_type', Q.notEq(WARMUP_SET_TYPE)),
    Q.where('deleted_at', Q.eq(null)),
    ...extraClauses
  );
}

function maxBy<T>(items: readonly T[], value: (item: T) => number): T {
  return items.reduce((best, current) => (value(current) > value(best) ? current : best));
}

function toRecordSetInput(set: EnrichedSet, workoutStartedAt?: number): RecordSetInput {
  return {
    id: set.id,
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
    setType: set.setType,
    completionStatus: set.completionStatus,
    setOrder: set.setOrder,
    createdAt: set.createdAt,
    workoutStartedAt: set.workoutStartedAt ?? workoutStartedAt,
  };
}

function isProgressiveOverloadSet(
  exercise: Pick<Exercise, 'trackingType'>,
  set: WorkoutLogSetSnapshot
): boolean {
  const resolved = resolvedTrackingType(exercise.trackingType, set);
  if (resolved === null) {
    return (set.reps ?? 0) !== 0;
  }

  return !isTimeOrDistanceTrackingType(resolved);
}

export class WorkoutAnalytics {
  private static async getEnrichedSetsForWorkout(workoutLog: WorkoutLog): Promise<EnrichedSet[]> {
    const logExercises = await workoutLog.logExercises.fetch();
    const activeExercises = logExercises.filter((le) => !le.deletedAt);

    if (activeExercises.length === 0) {
      return [];
    }

    const logExerciseIds = activeExercises.map((le) => le.id);
    const rawSets = await fetchPerformedWorkingSets(logExerciseIds);

    const logExerciseMap = new Map<string, { exerciseId: string; workoutLogId: string }>();
    activeExercises.forEach((le) => {
      logExerciseMap.set(le.id, { exerciseId: le.exerciseId, workoutLogId: le.workoutLogId });
    });

    return toPerformedWorkoutLogSetSnapshots(rawSets).map((set) => {
      const data = logExerciseMap.get(set.logExerciseId);
      return {
        ...set,
        exerciseId: data?.exerciseId ?? '',
        workoutLogId: data?.workoutLogId ?? '',
      };
    });
  }

  private static async getCompletedHistorySets(
    exerciseId: string,
    excludeWorkoutId: string,
    beforeStartedAt: number
  ): Promise<EnrichedSet[]> {
    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(
        Q.where('exercise_id', exerciseId),
        Q.where('workout_log_id', Q.notEq(excludeWorkoutId)),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    if (logExercises.length === 0) {
      return [];
    }

    const logExerciseIds = logExercises.map((le) => le.id);
    const rawSets = await fetchPerformedWorkingSets(logExerciseIds);

    const logExerciseMap = new Map<string, { exerciseId: string; workoutLogId: string }>();
    logExercises.forEach((le) => {
      logExerciseMap.set(le.id, { exerciseId: le.exerciseId, workoutLogId: le.workoutLogId });
    });

    const historicalSets = toPerformedWorkoutLogSetSnapshots(rawSets).map((set) => {
      const data = logExerciseMap.get(set.logExerciseId);
      return {
        ...set,
        exerciseId: data?.exerciseId ?? '',
        workoutLogId: data?.workoutLogId ?? '',
      };
    });
    const uniqueWorkoutIds = [
      ...new Set(historicalSets.map((set) => set.workoutLogId).filter(Boolean)),
    ];
    if (uniqueWorkoutIds.length === 0) {
      return [];
    }

    const completedWorkouts = await fetchByIds<WorkoutLog>(
      'workout_logs',
      'id',
      uniqueWorkoutIds,
      ...COMPLETED_LIVE_WORKOUT_CLAUSES,
      Q.where('started_at', Q.lt(beforeStartedAt))
    );
    const startedById = new Map(
      completedWorkouts.map((workout) => [workout.id, workout.startedAt ?? 0])
    );

    return historicalSets
      .filter((set) => startedById.has(set.workoutLogId))
      .map((set) => ({ ...set, workoutStartedAt: startedById.get(set.workoutLogId) }));
  }

  static async getExerciseRecordHistory(
    exerciseId: string,
    excludeWorkoutId: string,
    beforeStartedAt: number
  ): Promise<RecordSetInput[]> {
    const sets = await this.getCompletedHistorySets(exerciseId, excludeWorkoutId, beforeStartedAt);
    return sets.map((set) => toRecordSetInput(set));
  }

  static async detectPersonalRecords(
    workoutLog: WorkoutLog,
    bodyWeightKg?: number
  ): Promise<PersonalRecord[]> {
    const records: PersonalRecord[] = [];
    const [resolvedBodyWeightKg, countBothExerciseIds, sets] = await Promise.all([
      bodyWeightKg !== undefined
        ? Promise.resolve(bodyWeightKg)
        : UserMetricService.getUserBodyWeightKgForVolume(),
      ExerciseUserSettingsService.getCountBothExerciseIds(),
      this.getEnrichedSetsForWorkout(workoutLog),
    ]);
    const bwKg = resolvedBodyWeightKg;

    const exerciseSets = new Map<string, EnrichedSet[]>();
    for (const set of sets) {
      const exerciseId = set.exerciseId ?? '';
      if (!exerciseSets.has(exerciseId)) {
        exerciseSets.set(exerciseId, []);
      }

      exerciseSets.get(exerciseId)!.push(set);
    }

    for (const [exerciseId, logSets] of exerciseSets.entries()) {
      let exercise: Exercise;
      try {
        exercise = await database.get<Exercise>('exercises').find(exerciseId);
      } catch {
        continue;
      }

      const historicalSets = await this.getCompletedHistorySets(
        exerciseId,
        workoutLog.id,
        workoutLog.startedAt ?? 0
      );
      const currentInputs = logSets.map((set) => toRecordSetInput(set, workoutLog.startedAt ?? 0));
      records.push(
        ...detectExerciseRecords({
          exercise: {
            equipmentType: exercise.equipmentType,
            trackingType: exercise.trackingType,
          },
          exerciseId,
          exerciseName: exercise.name ?? '',
          currentSets: currentInputs,
          historicalSets: historicalSets.map((set) => toRecordSetInput(set)),
          context: {
            bodyWeightKg: bwKg,
            countBoth: countBothExerciseIds.has(exerciseId),
          },
        })
      );
    }

    return records;
  }

  static async getProgressiveOverloadData(
    exerciseId: string,
    timeframe?: { startDate: number; endDate: number }
  ): Promise<ProgressiveOverloadDataPoint[]> {
    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (logExercises.length === 0) {
      return [];
    }

    let exercise: Exercise;
    try {
      exercise = await database.get<Exercise>('exercises').find(exerciseId);
    } catch {
      return [];
    }

    const bodyWeightKg = await UserMetricService.getUserBodyWeightKgForVolume();

    const logExerciseIds = logExercises.map((le) => le.id);
    const rawSets = await fetchPerformedWorkingSets(logExerciseIds);

    const logExerciseMap = new Map<string, string>();
    logExercises.forEach((le) => {
      logExerciseMap.set(le.id, le.workoutLogId);
    });

    const sets = toPerformedWorkoutLogSetSnapshots(rawSets)
      .map((set) => ({
        ...set,
        workoutLogId: logExerciseMap.get(set.logExerciseId) ?? '',
      }))
      .filter((set) => isProgressiveOverloadSet(exercise, set));

    let validSets = sets;
    if (timeframe) {
      const workoutIds = new Set(
        (
          await database
            .get<WorkoutLog>('workout_logs')
            .query(
              Q.where('started_at', Q.gte(timeframe.startDate)),
              Q.where('started_at', Q.lte(timeframe.endDate)),
              ...COMPLETED_LIVE_WORKOUT_CLAUSES
            )
            .fetch()
        ).map((log) => log.id)
      );
      validSets = sets.filter((s) => workoutIds.has(s.workoutLogId ?? ''));
    } else {
      const completedWorkoutIds = new Set(
        (
          await database
            .get<WorkoutLog>('workout_logs')
            .query(...COMPLETED_LIVE_WORKOUT_CLAUSES)
            .fetch()
        ).map((log) => log.id)
      );
      validSets = sets.filter((s) => completedWorkoutIds.has(s.workoutLogId ?? ''));
    }

    const volFor = (set: (typeof sets)[0]) =>
      calculateTrackedSetVolume(set, exercise, bodyWeightKg);

    const workoutData = new Map<string, (typeof sets)[0]>();

    for (const set of validSets) {
      const workoutLogId = set.workoutLogId ?? '';
      const existing = workoutData.get(workoutLogId);
      if (!existing || volFor(set) > volFor(existing)) {
        workoutData.set(workoutLogId, set);
      }
    }

    const dataPoints: ProgressiveOverloadDataPoint[] = [];

    for (const [workoutId, set] of workoutData.entries()) {
      try {
        const workout = await database.get<WorkoutLog>('workout_logs').find(workoutId);
        dataPoints.push({
          date: workout.startedAt ?? 0,
          weight: set.weight ?? 0,
          reps: set.reps ?? 0,
          volume: volFor(set),
          estimated1RM: calculateTracked1RM(set, exercise, bodyWeightKg),
        });
      } catch {
        continue;
      }
    }

    return dataPoints.sort((a, b) => a.date - b.date);
  }

  static async getPerformed1RMDate(
    exerciseId: string,
    targetWeight: number,
    sinceDate: number
  ): Promise<number | null> {
    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (logExercises.length === 0) {
      return null;
    }

    const logExerciseIds = logExercises.map((le) => le.id);
    const logExerciseMap = new Map(logExercises.map((le) => [le.id, le.workoutLogId]));

    let exercise: Exercise | null = null;
    try {
      exercise = await database.get<Exercise>('exercises').find(exerciseId);
    } catch {
      exercise = null;
    }

    const trackingType = parseExerciseTrackingType(exercise?.trackingType);
    const rawSets = await fetchPerformedWorkingSets(
      logExerciseIds,
      Q.where('reps', 1),
      ...(trackingType === null ? [Q.where('weight', Q.gte(targetWeight))] : [])
    );

    let sets = toPerformedWorkoutLogSetSnapshots(rawSets);
    if (trackingType !== null && exercise) {
      const bodyWeightKg = await UserMetricService.getUserBodyWeightKgForVolume();
      const trackedExercise = { trackingType, equipmentType: exercise.equipmentType };
      sets = sets.filter((set) => {
        const resolved = resolvedTrackingType(trackingType, set);
        if (resolved === null) {
          return (set.weight ?? 0) >= targetWeight;
        }

        if (isTimeOrDistanceTrackingType(resolved)) {
          return false;
        }

        return effectiveLoadKg(trackedExercise, set, { bodyWeightKg }).loadKg >= targetWeight;
      });
    }

    if (sets.length === 0) {
      return null;
    }

    const workoutLogIds = Array.from(
      new Set(sets.map((set) => logExerciseMap.get(set.logExerciseId) ?? '').filter(Boolean))
    );

    if (workoutLogIds.length === 0) {
      return null;
    }

    const workouts = await fetchByIds<WorkoutLog>(
      'workout_logs',
      'id',
      workoutLogIds,
      Q.where('started_at', Q.gte(sinceDate)),
      ...COMPLETED_LIVE_WORKOUT_CLAUSES
    );

    const startTimes = workouts
      .map((workout) => workout.startedAt)
      .filter((startedAt): startedAt is number => startedAt != null);

    return startTimes.length > 0 ? Math.min(...startTimes) : null;
  }

  static async getRecentFirstSetAverage1RM(
    exerciseId: string,
    weeks: number = 2
  ): Promise<{ average1RM: number; setCount: number } | null> {
    const cutoffMs = Date.now() - weeks * 7 * MS_PER_SOLAR_DAY;

    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (logExercises.length === 0) {
      return null;
    }

    const workoutLogIds = [...new Set(logExercises.map((le) => le.workoutLogId).filter(Boolean))];
    if (workoutLogIds.length === 0) {
      return null;
    }

    const workouts = await fetchByIds<WorkoutLog>(
      'workout_logs',
      'id',
      workoutLogIds,
      Q.where('started_at', Q.gte(cutoffMs)),
      ...COMPLETED_LIVE_WORKOUT_CLAUSES
    );

    const validWorkoutIds = new Set(workouts.map((w) => w.id));
    const validLogExercises = logExercises.filter((le) => validWorkoutIds.has(le.workoutLogId));

    if (validLogExercises.length === 0) {
      return null;
    }

    let exercise: Exercise;
    try {
      exercise = await database.get<Exercise>('exercises').find(exerciseId);
    } catch {
      return null;
    }

    const bodyWeightKg = await UserMetricService.getUserBodyWeightKgForVolume();
    const logExerciseIds = validLogExercises.map((le) => le.id);

    const rawSets = await fetchPerformedWorkingSets(logExerciseIds);

    const logExerciseMap = new Map(validLogExercises.map((le) => [le.id, le.workoutLogId]));

    const sets = toPerformedWorkoutLogSetSnapshots(rawSets).filter((set) =>
      isProgressiveOverloadSet(exercise, set)
    );

    const setsByWorkout = new Map<string, typeof sets>();
    for (const set of sets) {
      const workoutId = logExerciseMap.get(set.logExerciseId) ?? '';
      if (!workoutId) {
        continue;
      }

      if (!setsByWorkout.has(workoutId)) {
        setsByWorkout.set(workoutId, []);
      }

      setsByWorkout.get(workoutId)!.push(set);
    }

    const firstSet1RMs: number[] = [];
    for (const workoutSets of setsByWorkout.values()) {
      const firstSet = workoutSets.reduce((earliest, current) => {
        if ((current.setOrder ?? 0) < (earliest.setOrder ?? 0)) {
          return current;
        }

        if ((current.setOrder ?? 0) > (earliest.setOrder ?? 0)) {
          return earliest;
        }

        return (current.createdAt ?? 0) < (earliest.createdAt ?? 0) ? current : earliest;
      });

      firstSet1RMs.push(calculateTracked1RM(firstSet, exercise, bodyWeightKg));
    }

    if (firstSet1RMs.length === 0) {
      return null;
    }

    const average1RM = firstSet1RMs.reduce((sum, v) => sum + v, 0) / firstSet1RMs.length;
    return { average1RM, setCount: firstSet1RMs.length };
  }

  static async calculateMuscleGroupVolume(
    workoutLogs: WorkoutLog[],
    timeframe?: { startDate: number; endDate: number }
  ): Promise<MuscleGroupVolume[]> {
    const muscleGroupVolume = new Map<string, { volume: number; exercises: Set<string> }>();

    let validWorkouts = workoutLogs;
    if (timeframe) {
      validWorkouts = workoutLogs.filter(
        (log) =>
          (log.startedAt ?? 0) >= timeframe.startDate && (log.startedAt ?? 0) <= timeframe.endDate
      );
    }

    const bodyWeightKg = await UserMetricService.getUserBodyWeightKgForVolume();
    const setsByWorkout = await Promise.all(
      validWorkouts.map((workout) => this.getEnrichedSetsForWorkout(workout))
    );

    const exercisesById = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      setsByWorkout.flatMap((sets) => sets.map((set) => set.exerciseId ?? ''))
    );

    for (const sets of setsByWorkout) {
      for (const set of sets) {
        const exercise = exercisesById.get(set.exerciseId ?? '');
        if (!exercise) {
          continue;
        }

        const resolved = resolvedTrackingType(exercise.trackingType, set);
        if (resolved === null && (set.reps ?? 0) === 0) {
          continue;
        }

        if (resolved !== null && isTimeOrDistanceTrackingType(resolved)) {
          continue;
        }

        const volume = calculateTrackedSetVolume(set, exercise, bodyWeightKg);
        const muscleGroup = exercise.muscleGroup ?? '';

        if (!muscleGroupVolume.has(muscleGroup)) {
          muscleGroupVolume.set(muscleGroup, { volume: 0, exercises: new Set() });
        }

        const groupData = muscleGroupVolume.get(muscleGroup)!;
        groupData.volume += volume;
        groupData.exercises.add(set.exerciseId ?? '');
      }
    }

    return Array.from(muscleGroupVolume.entries()).map(([muscleGroup, data]) => ({
      muscleGroup,
      totalVolume: data.volume,
      exerciseCount: data.exercises.size,
    }));
  }

  static async getPersonalBestForExercise(
    exerciseId: string
  ): Promise<{ weight: number; unit: string } | null> {
    const dataPoints = await this.getProgressiveOverloadData(exerciseId);
    if (dataPoints.length === 0) {
      return null;
    }

    let assisted = false;
    try {
      const exercise = await database.get<Exercise>('exercises').find(exerciseId);
      assisted = parseExerciseTrackingType(exercise.trackingType) === 'bodyweight_assisted';
    } catch {
      assisted = false;
    }

    const best = assisted
      ? dataPoints.reduce((lowest, point) => (point.weight < lowest.weight ? point : lowest))
      : maxBy(dataPoints, (dp) => dp.weight);
    const units = await SettingsService.getUnits();
    const unit = units === 'imperial' ? 'lbs' : 'kg';
    return { weight: Math.round(best.weight * 10) / 10, unit };
  }

  static async getAverageFrequencyPerWeek(
    exerciseId: string,
    weeks: number = 12
  ): Promise<{ value: number; unit: string }> {
    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (logExercises.length === 0) {
      return { value: 0, unit: 'perWeek' };
    }

    const logExerciseIds = logExercises.map((logExercise) => logExercise.id);
    const loggedSets = await fetchPerformedWorkingSets(logExerciseIds);
    const performedLogExerciseIds = new Set(loggedSets.map((set) => set.logExerciseId));
    const workoutLogIds = [
      ...new Set(
        logExercises
          .filter((logExercise) => performedLogExerciseIds.has(logExercise.id))
          .map((logExercise) => logExercise.workoutLogId)
          .filter(Boolean)
      ),
    ];

    if (workoutLogIds.length === 0) {
      return { value: 0, unit: 'perWeek' };
    }

    const rangeStartDayMs = localDayKeyPlusCalendarDaysFromNow(-weeks * 7);

    const completedLogs = await fetchByIds<WorkoutLog>(
      'workout_logs',
      'id',
      workoutLogIds,
      Q.where('completed_at', Q.gte(rangeStartDayMs)),
      ...COMPLETED_LIVE_WORKOUT_CLAUSES
    );

    const uniqueWorkoutsPerWeek = new Map<number, Set<string>>();
    for (const log of completedLogs) {
      const completedAt = log.completedAt ?? 0;
      const weekIndex = localCalendarWeekIndexSince(completedAt, rangeStartDayMs);
      if (!uniqueWorkoutsPerWeek.has(weekIndex)) {
        uniqueWorkoutsPerWeek.set(weekIndex, new Set());
      }

      uniqueWorkoutsPerWeek.get(weekIndex)!.add(log.id);
    }

    const totalWeeks = Math.max(1, weeks);
    const totalOccurrences = Array.from(uniqueWorkoutsPerWeek.values()).reduce(
      (sum, set) => sum + set.size,
      0
    );

    const value = Math.round((totalOccurrences / totalWeeks) * 10) / 10;
    return { value, unit: 'perWeek' };
  }
}
