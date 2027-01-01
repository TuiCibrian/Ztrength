import './weeklyProgressionMocks';

import { database } from '@/database/database-instance';
import Exercise, { type EquipmentType, type MechanicType } from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import type { ExerciseTrackingType } from '@/utils/exerciseTracking';
import { parseSetPrescription } from '@/utils/setPrescription';

import { settingsGetMock } from './settingsGetMock';
import { useWeeklyProgressionDatabase } from './weeklyProgressionHarness';

useWeeklyProgressionDatabase();

type SeedSet = {
  weight: number;
  reps: number;
  durationS?: number;
  distanceM?: number;
  status?: 'planned' | 'performed';
};

async function seedExercise(
  name: string,
  options: {
    trackingType?: ExerciseTrackingType;
    equipmentType?: EquipmentType;
    mechanicType?: MechanicType;
  } = {}
) {
  return database.write(async () =>
    database.get<Exercise>('exercises').create((row) => {
      row.name = name;
      row.muscleGroup = 'chest';
      row.equipmentType = options.equipmentType ?? 'barbell';
      row.mechanicType = options.mechanicType ?? 'compound';
      row.loadMultiplier = 1;
      row.trackingType = options.trackingType;
      row.createdAt = 1;
      row.updatedAt = 1;
    })
  );
}

async function seedTemplate(name: string) {
  return database.write(async () =>
    database.get<WorkoutTemplate>('workout_templates').create((row) => {
      row.name = name;
      row.createdAt = 1;
      row.updatedAt = 1;
    })
  );
}

async function seedWorkout(
  options: {
    templateId?: string;
    exerciseId: string;
    completedAt?: number;
    createdAt?: number;
  },
  sets: SeedSet[]
) {
  return database.write(async () => {
    const log = database.get<WorkoutLog>('workout_logs').prepareCreate((row) => {
      row.templateId = options.templateId;
      row.workoutName = 'Session';
      row.startedAt = options.createdAt ?? options.completedAt ?? 1;
      row.completedAt = options.completedAt;
      row.createdAt = options.createdAt ?? options.completedAt ?? 1;
      row.updatedAt = options.createdAt ?? options.completedAt ?? 1;
    });
    const block = database.get<WorkoutLogExercise>('workout_log_exercises').prepareCreate((row) => {
      row.workoutLogId = log.id;
      row.exerciseId = options.exerciseId;
      row.exerciseOrder = 1;
      row.createdAt = options.createdAt ?? options.completedAt ?? 1;
      row.updatedAt = options.createdAt ?? options.completedAt ?? 1;
    });
    const rows = sets.map((set, index) =>
      database.get<WorkoutLogSet>('workout_log_sets').prepareCreate((row) => {
        row.logExerciseId = block.id;
        row.setOrder = index + 1;
        row.weight = set.weight;
        row.reps = set.reps;
        row.durationS = set.durationS;
        row.distanceM = set.distanceM;
        row.restTimeAfter = 90;
        row.completionStatus = set.status ?? 'performed';
        row.setType = 'normal';
        row.rirRecorded = false;
      })
    );
    await database.batch(log, block, ...rows);
    return { log, block, sets: rows };
  });
}

describe('previous column source', () => {
  beforeEach(() => {
    SettingsService.get = settingsGetMock({ workoutAutonomy: 'suggest' });
  });

  it('keeps all-workout previous for progression while storing the routine previous separately', async () => {
    const exercise = await seedExercise('Bench press');
    const routine = await seedTemplate('Upper');
    const other = await seedTemplate('Lower');
    await seedWorkout({ templateId: routine.id, exerciseId: exercise.id, completedAt: 1000 }, [
      { weight: 80, reps: 8 },
    ]);
    await seedWorkout({ templateId: other.id, exerciseId: exercise.id, completedAt: 2000 }, [
      { weight: 100, reps: 8 },
    ]);
    const current = await seedWorkout({ templateId: routine.id, exerciseId: exercise.id }, [
      { weight: 60, reps: 8, status: 'planned' },
    ]);

    await WorkoutProgressionService.applyStartProgression(current.log.id);

    const prescription = parseSetPrescription(current.sets[0].prescriptionJson);
    expect(prescription?.previous).toEqual({ weightKg: 100, reps: 8 });
    expect(prescription?.routinePrevious).toEqual({ weightKg: 80, reps: 8 });
    expect(prescription?.recommendation.weightKg).toBeGreaterThan(80);
  });

  it('shows no routine previous without a finished workout of that routine', async () => {
    const exercise = await seedExercise('Bench press');
    const routine = await seedTemplate('Upper');
    const other = await seedTemplate('Lower');
    await seedWorkout({ templateId: other.id, exerciseId: exercise.id, completedAt: 2000 }, [
      { weight: 100, reps: 8 },
    ]);
    const current = await seedWorkout({ templateId: routine.id, exerciseId: exercise.id }, [
      { weight: 60, reps: 8, status: 'planned' },
    ]);

    await WorkoutProgressionService.applyStartProgression(current.log.id);

    const prescription = parseSetPrescription(current.sets[0].prescriptionJson);
    expect(prescription?.previous).toEqual({ weightKg: 100, reps: 8 });
    expect(prescription?.routinePrevious).toBeUndefined();
  });

  it('uses the latest completed workout of the routine, not the latest row written', async () => {
    const exercise = await seedExercise('Bench press');
    const firstRoutine = await seedTemplate('Upper A');
    const routine = await seedTemplate('Upper B');
    await seedWorkout(
      { templateId: routine.id, exerciseId: exercise.id, completedAt: 1000, createdAt: 3000 },
      [{ weight: 80, reps: 8 }]
    );
    await seedWorkout(
      { templateId: routine.id, exerciseId: exercise.id, completedAt: 2000, createdAt: 1000 },
      [{ weight: 90, reps: 8 }]
    );
    await seedWorkout(
      { templateId: firstRoutine.id, exerciseId: exercise.id, completedAt: 3000, createdAt: 4000 },
      [{ weight: 120, reps: 8 }]
    );
    const current = await seedWorkout({ templateId: routine.id, exerciseId: exercise.id }, [
      { weight: 60, reps: 8, status: 'planned' },
    ]);

    await WorkoutProgressionService.applyStartProgression(current.log.id);

    expect(parseSetPrescription(current.sets[0].prescriptionJson)?.routinePrevious).toEqual({
      weightKg: 90,
      reps: 8,
    });
  });

  it('carries duration for a time exercise and keeps legacy retyped sets as weight and reps', async () => {
    const plank = await seedExercise('Plank', {
      trackingType: 'duration',
      equipmentType: 'bodyweight',
      mechanicType: 'stretching',
    });
    const routine = await seedTemplate('Core');
    await seedWorkout({ templateId: routine.id, exerciseId: plank.id, completedAt: 1000 }, [
      { weight: 0, reps: 0, durationS: 45 },
    ]);
    const current = await seedWorkout({ templateId: routine.id, exerciseId: plank.id }, [
      { weight: 0, reps: 0, durationS: 60, status: 'planned' },
    ]);

    await WorkoutProgressionService.applyStartProgression(current.log.id);

    const prescription = parseSetPrescription(current.sets[0].prescriptionJson);
    expect(prescription?.previous).toEqual({ weightKg: 0, reps: 0, durationS: 45 });
    expect(prescription?.routinePrevious).toEqual({ weightKg: 0, reps: 0, durationS: 45 });
    expect(prescription?.plan).toEqual({ weightKg: 0, reps: 0 });
    expect(current.sets[0].adjustmentJson).toBeFalsy();

    const legacyExercise = await seedExercise('Legacy plank', {
      trackingType: 'duration',
      equipmentType: 'bodyweight',
      mechanicType: 'stretching',
    });
    await seedWorkout(
      { templateId: routine.id, exerciseId: legacyExercise.id, completedAt: 1500 },
      [{ weight: 0, reps: 60 }]
    );
    const legacyCurrent = await seedWorkout(
      { templateId: routine.id, exerciseId: legacyExercise.id },
      [{ weight: 0, reps: 10, status: 'planned' }]
    );

    await WorkoutProgressionService.applyStartProgression(legacyCurrent.log.id);

    expect(parseSetPrescription(legacyCurrent.sets[0].prescriptionJson)?.previous).toEqual({
      weightKg: 0,
      reps: 60,
    });
  });

  it('carries distance and duration for a distance and time exercise', async () => {
    const bike = await seedExercise('Bike', {
      trackingType: 'distance_duration',
      equipmentType: 'cardio',
      mechanicType: 'cardio',
    });
    const routine = await seedTemplate('Cardio');
    await seedWorkout({ templateId: routine.id, exerciseId: bike.id, completedAt: 1000 }, [
      { weight: 0, reps: 0, durationS: 900, distanceM: 5000 },
    ]);
    const current = await seedWorkout({ templateId: routine.id, exerciseId: bike.id }, [
      { weight: 0, reps: 0, durationS: 1200, distanceM: 6000, status: 'planned' },
    ]);

    await WorkoutProgressionService.applyStartProgression(current.log.id);

    expect(parseSetPrescription(current.sets[0].prescriptionJson)?.previous).toEqual({
      weightKg: 0,
      reps: 0,
      durationS: 900,
      distanceM: 5000,
    });
  });

  it('shows both previous sources in manual mode without changing the copied plan', async () => {
    SettingsService.get = settingsGetMock({ workoutAutonomy: 'manual' });
    const exercise = await seedExercise('Bench press');
    const routine = await seedTemplate('Upper');
    const other = await seedTemplate('Lower');
    await seedWorkout({ templateId: routine.id, exerciseId: exercise.id, completedAt: 1000 }, [
      { weight: 80, reps: 8 },
      { weight: 80, reps: 8 },
    ]);
    await seedWorkout({ templateId: other.id, exerciseId: exercise.id, completedAt: 2000 }, [
      { weight: 100, reps: 8 },
      { weight: 100, reps: 8 },
    ]);
    const current = await seedWorkout({ templateId: routine.id, exerciseId: exercise.id }, [
      { weight: 60, reps: 8, status: 'planned' },
      { weight: 55, reps: 10, status: 'planned' },
    ]);

    expect(await WorkoutProgressionService.applyStartProgression(current.log.id)).toBe(0);

    for (const [index, set] of current.sets.entries()) {
      expect(set.weight).toBe(index === 0 ? 60 : 55);
      expect(set.reps).toBe(index === 0 ? 8 : 10);
      expect(set.adjustmentJson).toBeFalsy();
      expect(set.deletedAt).toBeFalsy();
      const prescription = parseSetPrescription(set.prescriptionJson);
      expect(prescription?.previous).toEqual({ weightKg: 100, reps: 8 });
      expect(prescription?.routinePrevious).toEqual({ weightKg: 80, reps: 8 });
      expect(prescription?.plan).toEqual({ weightKg: set.weight, reps: set.reps });
      expect(prescription?.recommendation).toEqual({ weightKg: set.weight, reps: set.reps });
      expect(prescription?.planRepsInReserve).toBeUndefined();
      expect(prescription?.droppedSetIds).toBeUndefined();
      expect(prescription?.workingSetCount).toBe(2);
    }
  });
});
