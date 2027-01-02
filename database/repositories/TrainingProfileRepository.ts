import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds } from '@/database/queryByIds';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import {
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  TIMEZONE_QUERY_BUFFER_MS,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { parseExerciseTrackingType } from '@/utils/exerciseTracking';
import type { TrainingEntry, WeekStart } from '@/utils/trainingProfile';
import { weekStartOf } from '@/utils/trainingProfile';
import { isStrengthWorkout, workoutDay } from '@/utils/trainingStats/day';
import { isDayInWindow } from '@/utils/trainingStats/periods';
import { shownVolumeByWorkoutId } from '@/utils/trainingStats/volume';
import {
  countStrengthWorkoutsInWeek,
  type WeeklyStrengthWorkout,
} from '@/utils/weeklyWorkoutProgress';
import { workoutDurationMs } from '@/utils/workoutDuration';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

export type TrainingWorkout = TrainingEntry & {
  name: string;
  startedAt: number;
  completedAt: number | null;
  type: string | null;
  activity: string | null;
  distanceM: number | null;
};

export type FinishedWorkoutWindow = { start: number; endExclusive: number };

export type FeedExercise = { key: string; exercise: Exercise; sets: number };

export type FeedItem = { log: WorkoutLog; exercises: FeedExercise[]; volumeKg: number };

export type FeedPage = { items: FeedItem[]; hasMore: boolean };

const completedClauses = () => [
  Q.where('completed_at', Q.notEq(null)),
  Q.where('deleted_at', Q.eq(null)),
];

const FINISHED_WORKOUT_DAY_QUERY_BUFFER_MS = 4 * TIMEZONE_QUERY_BUFFER_MS;

type FinishedWorkoutDayRow = {
  started_at?: number | null;
  completed_at?: number | null;
  timezone?: string | null;
  type?: string | null;
  activity?: string | null;
};

function plainSet(set: WorkoutLogSet) {
  return {
    id: set.id,
    logExerciseId: set.logExerciseId,
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
    setType: set.setType,
    completionStatus: set.completionStatus,
  };
}

function plainLogExercise(row: WorkoutLogExercise) {
  return {
    id: row.id,
    workoutLogId: row.workoutLogId,
    exerciseId: row.exerciseId,
  };
}

function plainExercise(exercise: Exercise) {
  return {
    id: exercise.id,
    trackingType: parseExerciseTrackingType(exercise.trackingType),
    equipmentType: exercise.equipmentType ?? null,
  };
}

export class TrainingProfileRepository {
  static async countStrengthWorkoutsInWeek(
    date: Date | number,
    weekStartsOn: WeekStart
  ): Promise<number> {
    const todayDay = localDayStartMs(typeof date === 'number' ? new Date(date) : date);
    const weekStart = weekStartOf(todayDay, weekStartsOn);
    const weekEnd = localDayKeyPlusCalendarDays(weekStart, 7);
    const rows: FinishedWorkoutDayRow[] = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        ...completedClauses(),
        Q.where('started_at', Q.gte(weekStart - FINISHED_WORKOUT_DAY_QUERY_BUFFER_MS)),
        Q.where('started_at', Q.lt(weekEnd + FINISHED_WORKOUT_DAY_QUERY_BUFFER_MS))
      )
      .unsafeFetchRaw();

    const workouts: WeeklyStrengthWorkout[] = rows.flatMap((row) =>
      typeof row.started_at === 'number' && Number.isFinite(row.started_at)
        ? [
            {
              startedAt: row.started_at,
              completedAt: row.completed_at ?? null,
              timezone: row.timezone ?? null,
              type: row.type ?? null,
              activity: row.activity ?? null,
            },
          ]
        : []
    );

    return countStrengthWorkoutsInWeek(workouts, weekStart, weekStartsOn);
  }

  static async hasFinishedWorkoutInWindow({
    start,
    endExclusive,
  }: FinishedWorkoutWindow): Promise<boolean> {
    const rows: FinishedWorkoutDayRow[] = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        ...completedClauses(),
        Q.where('started_at', Q.gte(start - FINISHED_WORKOUT_DAY_QUERY_BUFFER_MS)),
        Q.where('started_at', Q.lt(endExclusive + FINISHED_WORKOUT_DAY_QUERY_BUFFER_MS))
      )
      .unsafeFetchRaw();

    return rows.some((row) => {
      if (typeof row.started_at !== 'number' || !Number.isFinite(row.started_at)) {
        return false;
      }

      if (
        !isStrengthWorkout({
          completedAt: row.completed_at ?? null,
          type: row.type ?? null,
          activity: row.activity ?? null,
        })
      ) {
        return false;
      }

      return isDayInWindow(workoutDay({ startedAt: row.started_at, timezone: row.timezone }), {
        start,
        endExclusive,
      });
    });
  }

  static async fetchWorkouts(): Promise<TrainingWorkout[]> {
    const { logs, logExercises, sets, exercises = [] } = await fetchCompletedSetHistory();
    const [bodyWeightKg, countBothExerciseIds] = await Promise.all([
      UserMetricService.getUserBodyWeightKgForVolume(),
      ExerciseUserSettingsService.getCountBothExerciseIds(),
    ]);
    const volumeByLog = shownVolumeByWorkoutId({
      logs,
      logExercises: logExercises.map(plainLogExercise),
      sets: sets.map(plainSet),
      exercises: exercises.map(plainExercise),
      context: { bodyWeightKg, countBothExerciseIds },
    });

    return logs.map((log) => ({
      id: log.id,
      name: log.workoutName ?? '',
      startedAt: log.startedAt,
      completedAt: log.completedAt ?? null,
      type: log.type ?? null,
      activity: log.activity ?? null,
      distanceM: log.distanceM ?? null,
      day: localDayStartMs(wallClockDateInTimezone(log.startedAt, log.timezone)),
      durationMinutes: Math.max(0, Math.round(workoutDurationMs(log) / 60000)),
      volumeKg: volumeByLog.get(log.id) ?? 0,
    }));
  }

  static async fetchReps(startedFrom: number): Promise<Map<string, number>> {
    const { logExercises, sets } = await fetchCompletedSetHistory({ startedFrom });
    const logIds = new Map(logExercises.map((row) => [row.id, row.workoutLogId]));
    const reps = new Map<string, number>();

    for (const set of sets) {
      const logId = logIds.get(set.logExerciseId);
      if (logId && isWorkingSet(set)) {
        reps.set(logId, (reps.get(logId) ?? 0) + (set.reps ?? 0));
      }
    }

    return reps;
  }

  static async fetchFeed(limit: number): Promise<FeedPage> {
    const rows = await database
      .get<WorkoutLog>('workout_logs')
      .query(...completedClauses(), Q.sortBy('started_at', Q.desc), Q.take(limit + 1))
      .fetch();
    const logs = rows.slice(0, limit);
    const logExercises = await fetchByIds<WorkoutLogExercise>(
      'workout_log_exercises',
      'workout_log_id',
      logs.map((log) => log.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const sets = await fetchByIds<WorkoutLogSet>(
      'workout_log_sets',
      'log_exercise_id',
      logExercises.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const exercises = await fetchByIds<Exercise>(
      'exercises',
      'id',
      logExercises.map((row) => row.exerciseId ?? '').filter(Boolean)
    );
    const [bodyWeightKg, countBothExerciseIds] = await Promise.all([
      UserMetricService.getUserBodyWeightKgForVolume(),
      ExerciseUserSettingsService.getCountBothExerciseIds(),
    ]);
    const volumeByLog = shownVolumeByWorkoutId({
      logs,
      logExercises: logExercises.map(plainLogExercise),
      sets: sets.map(plainSet),
      exercises: exercises.map(plainExercise),
      context: { bodyWeightKg, countBothExerciseIds },
    });
    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const counts = new Map<string, number>();

    for (const set of sets) {
      if (isWorkingSet(set)) {
        counts.set(set.logExerciseId, (counts.get(set.logExerciseId) ?? 0) + 1);
      }
    }

    const ordered = [...logExercises].sort(
      (a, b) => (a.exerciseOrder ?? 0) - (b.exerciseOrder ?? 0)
    );
    const items = logs.map((log) => ({
      log,
      volumeKg: volumeByLog.get(log.id) ?? 0,
      exercises: ordered.flatMap((row) => {
        const exercise = exerciseById.get(row.exerciseId ?? '');
        const count = counts.get(row.id) ?? 0;

        return row.workoutLogId === log.id && exercise && count > 0
          ? [{ key: row.id, exercise, sets: count }]
          : [];
      }),
    }));

    return { items, hasMore: rows.length > limit };
  }
}
