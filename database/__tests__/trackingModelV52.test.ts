jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn(async () => {}) }));
jest.mock('@/database/preMigrationBackup', () => ({
  createPreRestoreBackup: jest.fn(async () => {}),
}));
jest.mock('@/database/services/AppExerciseCatalogueService', () => ({
  AppExerciseCatalogueService: { sync: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { backfillExerciseSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { backfillPortionSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/MuscleService', () => ({
  MuscleService: {
    backfillExerciseMuscles: jest.fn(async () => {}),
    seedMuscles: jest.fn(async () => new Map()),
  },
}));
jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;

  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});

import { Q } from '@nozbe/watermelondb';

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import { migrations } from '@/database/migrations';
import migrationV52 from '@/database/migrations/2026/12/migration-v52';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { schema } from '@/database/schema';
import { validateExportDump } from '@/database/schemaToZod';
import { WorkoutService } from '@/database/services/WorkoutService';
import { workoutDurationMs } from '@/utils/workoutDuration';

const NOW = 1_800_000_000_000;

async function resetDatabase() {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
}

async function seedFullGraph() {
  await database.write(async () => {
    const exercise = await database.get<Exercise>('exercises').create((record) => {
      record._raw.id = 'custom-plank';
      record.name = 'Weighted Plank';
      record.description = '';
      record.muscleGroup = 'core';
      record.equipmentType = 'bodyweight';
      record.trackingType = 'duration';
      record.mechanicType = 'isolation';
      record.source = 'user';
      record.loadMultiplier = 0;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });

    const template = await database.get<WorkoutTemplate>('workout_templates').create((record) => {
      record.name = 'Core';
      record.isArchived = false;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    const templateExercise = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .create((record) => {
        record.templateId = template.id;
        record.exerciseId = exercise.id;
        record.exerciseOrder = 0;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    await database.get<WorkoutTemplateSet>('workout_template_sets').create((record) => {
      record.templateExerciseId = templateExercise.id;
      record.targetReps = 0;
      record.targetWeight = 0;
      record.targetDurationS = 90;
      record.targetDistanceM = 12.5;
      record.restTimeAfter = 60;
      record.setOrder = 0;
      record.setType = 'normal';
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });

    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      record.templateId = template.id;
      record.workoutName = 'Core Day';
      record.startedAt = NOW;
      record.completedAt = NOW + 300_000;
      record.pausedAt = NOW + 60_000;
      record.pausedMs = 50_000;
      record.totalVolume = 4321;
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
      record.reps = 0;
      record.weight = 10;
      record.durationS = 90;
      record.distanceM = 12.5;
      record.restTimeAfter = 60;
      record.repsInReserve = 0;
      record.completionStatus = 'performed';
      record.difficultyLevel = 5;
      record.setType = 'normal';
      record.setOrder = 0;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
  });
}

beforeEach(resetDatabase);

describe('schema 52 migration', () => {
  it('is the current schema version and adds only optional columns', () => {
    expect(CURRENT_DATABASE_VERSION).toBe(52);
    expect(schema.version).toBe(52);
    expect(migrations.sortedMigrations.at(-1)?.toVersion).toBe(52);
    expect(migrationV52.toVersion).toBe(52);

    const columns = migrationV52.steps.flatMap((step) =>
      step.type === 'add_columns'
        ? step.columns.map((column) => ({ name: column.name, table: step.table, ...column }))
        : []
    );
    expect(columns.map(({ name, table }) => `${table}.${name}`).sort()).toEqual([
      'exercises.tracking_type',
      'workout_log_sets.distance_m',
      'workout_log_sets.duration_s',
      'workout_logs.paused_at',
      'workout_logs.paused_ms',
      'workout_template_sets.target_distance_m',
      'workout_template_sets.target_duration_s',
    ]);
    expect(columns.every(({ isOptional }) => isOptional === true)).toBe(true);
    expect(columns.every((column) => !('defaultValue' in column))).toBe(true);

    for (const { name, table } of columns) {
      const declared = schema.tables[table].columns[name];
      expect(declared).toMatchObject({
        name,
        isOptional: true,
        type: table === 'exercises' ? 'string' : 'number',
      });
    }
  });
});

describe('backup round trip with the tracking fields', () => {
  it('dumps and restores every new field without changing totals', async () => {
    await seedFullGraph();
    const beforeLog = (await database.get<WorkoutLog>('workout_logs').query(Q.take(1)).fetch())[0];
    const beforeDuration = workoutDurationMs(beforeLog);

    const dump = await dumpDatabase();
    const parsed = JSON.parse(dump);

    expect(validateExportDump(parsed).success).toBe(true);
    expect(parsed.exercises[0]).toMatchObject({ tracking_type: 'duration' });
    expect(parsed.workout_logs[0]).toMatchObject({ paused_at: NOW + 60_000, paused_ms: 50_000 });
    expect(parsed.workout_log_sets[0]).toMatchObject({ duration_s: 90, distance_m: 12.5 });
    expect(parsed.workout_template_sets[0]).toMatchObject({
      target_duration_s: 90,
      target_distance_m: 12.5,
    });

    await restoreDatabase(dump);

    const exercise = await database.get<Exercise>('exercises').find('custom-plank');
    expect(exercise.trackingType).toBe('duration');

    const log = (await database.get<WorkoutLog>('workout_logs').query(Q.take(1)).fetch())[0];
    expect(log.totalVolume).toBe(4321);
    expect(log.pausedAt).toBe(NOW + 60_000);
    expect(log.pausedMs).toBe(50_000);
    expect(workoutDurationMs(log)).toBe(beforeDuration);

    const sets = await database.get<WorkoutLogSet>('workout_log_sets').query().fetch();
    expect(sets).toHaveLength(1);
    expect(sets[0].durationS).toBe(90);
    expect(sets[0].distanceM).toBe(12.5);

    const templateSets = await database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .query()
      .fetch();
    expect(templateSets).toHaveLength(1);
    expect(templateSets[0].targetDurationS).toBe(90);
    expect(templateSets[0].targetDistanceM).toBe(12.5);
  });

  it('copies set duration and distance when duplicating a workout log', async () => {
    await seedFullGraph();
    const original = (await database.get<WorkoutLog>('workout_logs').query(Q.take(1)).fetch())[0];

    const copy = await WorkoutService.duplicateWorkoutLog(original.id);
    const copyExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('workout_log_id', copy.id))
      .fetch();
    const copySets = await database
      .get<WorkoutLogSet>('workout_log_sets')
      .query(Q.where('log_exercise_id', copyExercises[0].id))
      .fetch();

    expect(copySets).toHaveLength(1);
    expect(copySets[0].durationS).toBe(90);
    expect(copySets[0].distanceM).toBe(12.5);
  });

  it('restores a schema 51 backup with the same old totals and empty new fields', async () => {
    const dump = JSON.stringify({
      _exportVersion: 51,
      exercises: [
        {
          id: 'old-exercise',
          name: 'Old Bench',
          description: '',
          muscle_group: 'chest',
          equipment_type: 'barbell',
          mechanic_type: 'compound',
          source: 'user',
          load_multiplier: 1,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      workout_logs: [
        {
          id: 'old-log',
          template_id: '',
          workout_name: 'Old Session',
          started_at: NOW,
          completed_at: NOW + 1_800_000,
          total_volume: 1234.5,
          exhaustion_level: 5,
          workout_score: 5,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      workout_log_exercises: [
        {
          id: 'old-log-exercise',
          workout_log_id: 'old-log',
          exercise_id: 'old-exercise',
          exercise_order: 0,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      workout_log_sets: [
        {
          id: 'old-set',
          log_exercise_id: 'old-log-exercise',
          reps: 10,
          weight: 100,
          rest_time_after: 60,
          reps_in_reserve: 0,
          completion_status: 'performed',
          set_type: 'normal',
          set_order: 0,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
    });

    expect(validateExportDump(JSON.parse(dump)).success).toBe(true);
    await restoreDatabase(dump);

    const exercise = await database.get<Exercise>('exercises').find('old-exercise');
    expect(exercise.trackingType ?? null).toBeNull();
    const log = await database.get<WorkoutLog>('workout_logs').find('old-log');
    expect(log.totalVolume).toBe(1234.5);
    expect(log.pausedAt ?? null).toBeNull();
    expect(log.pausedMs ?? null).toBeNull();
    expect(workoutDurationMs(log)).toBe(1_800_000);
    const [set] = await database.get<WorkoutLogSet>('workout_log_sets').query().fetch();
    expect(set.weight).toBe(100);
    expect(set.reps).toBe(10);
    expect(set.durationS ?? null).toBeNull();
    expect(set.distanceM ?? null).toBeNull();
  });
});
