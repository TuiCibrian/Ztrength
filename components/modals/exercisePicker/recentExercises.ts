import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';

const RECENT_SESSION_LOOKBACK = 10;

export async function fetchRecentExercises(limit: number): Promise<Exercise[]> {
  const logs = await database
    .get<WorkoutLog>('workout_logs')
    .query(
      Q.where('completed_at', Q.notEq(null)),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('started_at', Q.desc),
      Q.take(RECENT_SESSION_LOOKBACK)
    )
    .fetch();

  const blocks = await fetchByIds<WorkoutLogExercise>(
    'workout_log_exercises',
    'workout_log_id',
    logs.map((log) => log.id),
    Q.where('deleted_at', Q.eq(null))
  );
  const sets = await fetchByIds<WorkoutLogSet>(
    'workout_log_sets',
    'log_exercise_id',
    blocks.map((block) => block.id),
    Q.where('deleted_at', Q.eq(null)),
    Q.where('completion_status', 'performed')
  );
  const performed = new Set(sets.map((set) => set.logExerciseId));
  const recency = new Map(logs.map((log, index) => [log.id, index]));

  const orderedIds = [
    ...new Set(
      blocks
        .filter((block) => performed.has(block.id))
        .sort(
          (a, b) =>
            (recency.get(a.workoutLogId) ?? 0) - (recency.get(b.workoutLogId) ?? 0) ||
            (a.exerciseOrder ?? 0) - (b.exerciseOrder ?? 0)
        )
        .map((block) => block.exerciseId)
    ),
  ];
  const live = await fetchMapByIds<Exercise>(
    'exercises',
    'id',
    orderedIds,
    Q.where('deleted_at', Q.eq(null))
  );

  return orderedIds.flatMap((id) => live.get(id) ?? []).slice(0, limit);
}
