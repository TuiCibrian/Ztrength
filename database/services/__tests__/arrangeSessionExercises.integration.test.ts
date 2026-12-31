import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { WorkoutService } from '@/database/services/WorkoutService';

const NOW = new Date(2026, 10, 20, 12, 0).getTime();

async function createSession(groups: (string | undefined)[], completed = false) {
  return database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      record.workoutName = 'Push';
      record.startedAt = NOW;
      record.completedAt = completed ? NOW : undefined;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    const logExercises: WorkoutLogExercise[] = [];
    for (const [index, groupId] of groups.entries()) {
      const logEx = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .create((record) => {
          record.workoutLogId = log.id;
          record.exerciseId = `exercise-${index}`;
          record.exerciseOrder = index + 1;
          record.groupId = groupId;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      logExercises.push(logEx);
      for (const set of [0, 1]) {
        await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
          record.logExerciseId = logEx.id;
          record.setOrder = index * 2 + set + 1;
          record.reps = 8;
          record.weight = 50;
          record.completionStatus = set === 0 ? 'performed' : 'planned';
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      }
    }

    return { log, ids: logExercises.map((logEx) => logEx.id) };
  });
}

async function live(logId: string) {
  const logExercises = await database
    .get<WorkoutLogExercise>('workout_log_exercises')
    .query(Q.where('workout_log_id', logId), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  const sets = await database
    .get<WorkoutLogSet>('workout_log_sets')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

  return {
    exercises: logExercises
      .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
      .map((logEx) => [logEx.id, logEx.exerciseOrder, logEx.groupId ?? null]),
    sets: sets
      .sort((a, b) => a.setOrder - b.setOrder)
      .map((set) => [set.logExerciseId, set.setOrder, set.completionStatus]),
  };
}

describe('WorkoutService.arrangeSessionExercises', () => {
  it('removes, reorders and dissolves a superset left with one member', async () => {
    const { log, ids } = await createSession(['g', 'g', undefined, undefined]);
    const [a, b, c, d] = ids;

    await WorkoutService.arrangeSessionExercises(log.id, {
      orderedIds: [c, a],
      removedIds: [b],
    });

    expect(await live(log.id)).toEqual({
      exercises: [
        [c, 1, null],
        [a, 2, null],
        [d, 3, null],
      ],
      sets: [
        [c, 1, 'performed'],
        [c, 2, 'planned'],
        [a, 3, 'performed'],
        [a, 4, 'planned'],
        [d, 5, 'performed'],
        [d, 6, 'planned'],
      ],
    });
  });

  it('keeps a whole superset grouped', async () => {
    const { log, ids } = await createSession(['g', 'g', undefined]);
    const [a, b, c] = ids;

    await WorkoutService.arrangeSessionExercises(log.id, {
      orderedIds: [c, a, b],
      removedIds: [],
    });

    expect((await live(log.id)).exercises).toEqual([
      [c, 1, null],
      [a, 2, 'g'],
      [b, 3, 'g'],
    ]);
  });

  it('refuses a finished workout and exercises of another one', async () => {
    const finished = await createSession([undefined], true);
    await expect(
      WorkoutService.arrangeSessionExercises(finished.log.id, {
        orderedIds: [],
        removedIds: finished.ids,
      })
    ).rejects.toThrow('completed');

    const running = await createSession([undefined]);
    await expect(
      WorkoutService.arrangeSessionExercises(running.log.id, {
        orderedIds: finished.ids,
        removedIds: running.ids,
      })
    ).rejects.toThrow('not found');
    expect((await live(running.log.id)).exercises).toHaveLength(1);
  });
});
