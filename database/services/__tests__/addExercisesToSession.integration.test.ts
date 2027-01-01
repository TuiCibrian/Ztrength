import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { WorkoutLogExerciseService } from '@/database/services/WorkoutLogExerciseService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';

jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { getSuggestedWeightAndRepsForExercise: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const suggest = jest.mocked(WorkoutTemplateService.getSuggestedWeightAndRepsForExercise);

async function createLog(completedAt?: number): Promise<WorkoutLog> {
  return database.write(() =>
    database.get<WorkoutLog>('workout_logs').create((log) => {
      log.templateId = 'template-test';
      log.workoutName = 'Session';
      log.startedAt = 1000;
      log.completedAt = completedAt;
      log.exhaustionLevel = 0;
      log.workoutScore = 0;
      log.createdAt = 1000;
      log.updatedAt = 1000;
    })
  );
}

async function blocksOf(log: WorkoutLog) {
  const blocks = (await database.get<WorkoutLogExercise>('workout_log_exercises').query().fetch())
    .filter((block) => block.workoutLogId === log.id)
    .sort((a, b) => (a.exerciseOrder ?? 0) - (b.exerciseOrder ?? 0));
  const sets = await database.get<WorkoutLogSet>('workout_log_sets').query().fetch();

  return blocks.map((block) => ({
    exerciseId: block.exerciseId,
    exerciseOrder: block.exerciseOrder,
    sets: sets
      .filter((set) => set.logExerciseId === block.id)
      .map((set) => ({
        weight: set.weight,
        reps: set.reps,
        setOrder: set.setOrder,
        status: set.completionStatus,
        type: set.setType,
      })),
  }));
}

describe('WorkoutLogExerciseService.addExercises', () => {
  beforeEach(() => {
    suggest.mockReset();
    suggest.mockImplementation(async (id) => ({ weightKg: id === 'b' ? 40 : 20, reps: 8 }));
  });

  it('appends one planned set per exercise, in the given order, after what is there', async () => {
    const log = await createLog();

    await WorkoutLogExerciseService.addExercises(log.id, ['a']);
    await WorkoutLogExerciseService.addExercises(log.id, ['c', 'b']);

    const planned = { reps: 8, status: 'planned', type: 'normal' };
    expect(await blocksOf(log)).toEqual([
      { exerciseId: 'a', exerciseOrder: 1, sets: [{ ...planned, weight: 20, setOrder: 1 }] },
      { exerciseId: 'c', exerciseOrder: 2, sets: [{ ...planned, weight: 20, setOrder: 2 }] },
      { exerciseId: 'b', exerciseOrder: 3, sets: [{ ...planned, weight: 40, setOrder: 3 }] },
    ]);
  });

  it('still adds an exercise whose suggestion fails, at 0 kg and 10 reps', async () => {
    const log = await createLog();
    suggest.mockRejectedValueOnce(new Error('no history'));

    await WorkoutLogExerciseService.addExercises(log.id, ['a', 'b']);

    const blocks = await blocksOf(log);
    expect(blocks.map((block) => [block.sets[0].weight, block.sets[0].reps])).toEqual([
      [0, 10],
      [40, 8],
    ]);
  });

  it('does not give a new time exercise its projected reps', async () => {
    const exercise = await database.write(() =>
      database.get<Exercise>('exercises').create((record) => {
        record.name = 'Plank';
        record.description = '';
        record.muscleGroup = 'core';
        record.equipmentType = 'bodyweight';
        record.mechanicType = 'isolation';
        record.source = 'user';
        record.loadMultiplier = 0;
        record.trackingType = 'duration';
        record.createdAt = 1000;
        record.updatedAt = 1000;
      })
    );
    suggest.mockResolvedValue({ weightKg: 0, reps: 14 });
    const log = await createLog();

    await WorkoutLogExerciseService.addExercises(log.id, [exercise.id]);

    const blocks = await blocksOf(log);
    expect(blocks[0].sets[0]).toMatchObject({ weight: 0, reps: 0, status: 'planned' });
  });

  it('refuses a completed workout and writes nothing', async () => {
    const log = await createLog(2000);

    await expect(WorkoutLogExerciseService.addExercises(log.id, ['a'])).rejects.toThrow(
      'completed workout'
    );
    expect(await blocksOf(log)).toEqual([]);
  });
});
