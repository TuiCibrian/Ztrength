import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { ExerciseService } from '@/database/services/ExerciseService';

const NOW = new Date(2026, 11, 30, 12, 0).getTime();

async function seedLoggedSet(exercise: Exercise): Promise<void> {
  await database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      record.templateId = '';
      record.workoutName = 'Past Session';
      record.startedAt = NOW;
      record.completedAt = NOW + 1000;
      record.exhaustionLevel = 5;
      record.workoutScore = 5;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    const logExercise = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .create((record) => {
        record.workoutLogId = log.id;
        record.exerciseId = exercise.id;
        record.exerciseOrder = 0;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
      record.logExerciseId = logExercise.id;
      record.setOrder = 0;
      record.reps = 60;
      record.weight = 0;
      record.restTimeAfter = 60;
      record.repsInReserve = 0;
      record.setType = 'normal';
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
  });
}

describe('ExerciseService tracking type with a real database', () => {
  it('changes only the type and leaves old logged sets untouched', async () => {
    const exercise = await ExerciseService.createExercise(
      'Plank',
      '',
      'core',
      'bodyweight',
      'isolation',
      1,
      undefined,
      'user',
      'duration'
    );
    expect(exercise.trackingType).toBe('duration');
    expect(await ExerciseService.hasExerciseHistory(exercise.id)).toBe(false);

    await seedLoggedSet(exercise);
    expect(await ExerciseService.hasExerciseHistory(exercise.id)).toBe(true);

    await ExerciseService.updateExercise(exercise.id, { trackingType: 'distance_duration' });

    const updated = await database.get<Exercise>('exercises').find(exercise.id);
    expect(updated.trackingType).toBe('distance_duration');
    const sets = await database.get<WorkoutLogSet>('workout_log_sets').query().fetch();
    expect(sets).toHaveLength(1);
    expect(sets[0].reps).toBe(60);
    expect(sets[0].weight).toBe(0);
    expect(sets[0].durationS ?? null).toBeNull();
    expect(sets[0].distanceM ?? null).toBeNull();
    expect(sets[0].deletedAt ?? null).toBeNull();
  });

  it('keeps a legacy exercise null after editing another field', async () => {
    const legacy = await database.write(async () =>
      database.get<Exercise>('exercises').create((record) => {
        record.name = 'Old Lift';
        record.description = '';
        record.muscleGroup = 'chest';
        record.equipmentType = 'barbell';
        record.mechanicType = 'compound';
        record.source = 'user';
        record.loadMultiplier = 1;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      })
    );
    expect(legacy.trackingType ?? null).toBeNull();

    await ExerciseService.updateExercise(legacy.id, { name: 'Renamed Lift' });

    const updated = await database.get<Exercise>('exercises').find(legacy.id);
    expect(updated.name).toBe('Renamed Lift');
    expect(updated.trackingType ?? null).toBeNull();
  });

  it('leaves a bundled exercise type alone even if an update asks for another one', async () => {
    const bundled = await database.write(async () =>
      database.get<Exercise>('exercises').create((record) => {
        record.name = 'Timed Plank';
        record.description = '';
        record.muscleGroup = 'core';
        record.equipmentType = 'bodyweight';
        record.mechanicType = 'isolation';
        record.source = 'app';
        record.loadMultiplier = 1;
        record.trackingType = 'duration';
        record.createdAt = NOW;
        record.updatedAt = NOW;
      })
    );

    await ExerciseService.updateExercise(bundled.id, {
      description: 'edited',
      trackingType: 'weight_reps',
    });

    const updated = await database.get<Exercise>('exercises').find(bundled.id);
    expect(updated.description).toBe('edited');
    expect(updated.trackingType).toBe('duration');
  });
});
