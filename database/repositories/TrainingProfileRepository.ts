import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds } from '@/database/queryByIds';
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { localDayStartMs, wallClockDateInTimezone } from '@/utils/calendarDate';
import type { TrainingEntry } from '@/utils/trainingProfile';
import { workoutDurationMs } from '@/utils/workoutDuration';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

export type TrainingWorkout = TrainingEntry & { name: string; startedAt: number };

export type FeedExercise = { key: string; exercise: Exercise; sets: number };

export type FeedItem = { log: WorkoutLog; exercises: FeedExercise[] };

export type FeedPage = { items: FeedItem[]; hasMore: boolean };

const completedClauses = () => [
  Q.where('completed_at', Q.notEq(null)),
  Q.where('deleted_at', Q.eq(null)),
];

export class TrainingProfileRepository {
  static async fetchWorkouts(): Promise<TrainingWorkout[]> {
    const logs = await database
      .get<WorkoutLog>('workout_logs')
      .query(...completedClauses())
      .fetch();

    return logs.map((log) => ({
      id: log.id,
      name: log.workoutName ?? '',
      startedAt: log.startedAt,
      day: localDayStartMs(wallClockDateInTimezone(log.startedAt, log.timezone)),
      durationMinutes: Math.max(0, Math.round(workoutDurationMs(log) / 60000)),
      volumeKg: log.totalVolume ?? 0,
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
