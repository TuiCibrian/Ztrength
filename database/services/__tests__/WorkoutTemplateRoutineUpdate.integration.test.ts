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

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type Schedule from '@/database/models/Schedule';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutPlan from '@/database/models/WorkoutPlan';
import type WorkoutPlanTemplate from '@/database/models/WorkoutPlanTemplate';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { ensureRows } from '@/utils/routineExercises';
import { toTemplateSetRows } from '@/utils/routineSets';
import { extractExerciseMetadata } from '@/utils/workout';

const NOW = 1_800_000_000_000;
const buttonWarmupPrescription = JSON.stringify({
  plan: { weightKg: 20, reps: 5 },
  recommendation: { weightKg: 20, reps: 5 },
  warmupButton: true,
});

async function resetDatabase() {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
}

async function createExerciseInWriter(
  id: string,
  name: string,
  equipmentType = 'barbell',
  trackingType?: 'duration' | 'distance_duration'
) {
  return database.get<Exercise>('exercises').create((record) => {
    record._raw.id = id;
    record.name = name;
    record.description = '';
    record.muscleGroup = 'chest';
    record.equipmentType = equipmentType as any;
    record.mechanicType = 'compound';
    record.source = 'user';
    record.loadMultiplier = 1;
    if (trackingType) {
      record.trackingType = trackingType;
    }

    record.createdAt = NOW;
    record.updatedAt = NOW;
  });
}

async function createExercise(id: string, name: string, equipmentType = 'barbell') {
  return database.write(() => createExerciseInWriter(id, name, equipmentType));
}

async function seedRoutine() {
  return database.write(async () => {
    const bench = await createExerciseInWriter('bench', 'Bench press');
    const row = await createExerciseInWriter('row', 'Row');
    const curl = await createExerciseInWriter('curl', 'Curl');
    await createExerciseInWriter('squat', 'Squat');

    const template = await database.get<WorkoutTemplate>('workout_templates').create((record) => {
      record._raw.id = 'template-1';
      record.name = 'Day 1';
      record.description = 'Push and pull';
      record.workoutInsightsType = 'algorithm';
      record.type = 'strength';
      record.icon = 'dumbbell';
      record.isArchived = false;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    const te1 = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .create((record) => {
        record._raw.id = 'te-1';
        record.templateId = template.id;
        record.exerciseId = bench.id;
        record.notes = 'Pause at chest';
        record.exerciseOrder = 1;
        record.groupId = 'group-1';
        record.progressionJson = JSON.stringify({
          type: 'double_progression',
          repMin: 8,
          repMax: 12,
        });
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    const te2 = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .create((record) => {
        record._raw.id = 'te-2';
        record.templateId = template.id;
        record.exerciseId = row.id;
        record.notes = 'Squeeze';
        record.exerciseOrder = 2;
        record.groupId = 'group-1';
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
    const te3 = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .create((record) => {
        record._raw.id = 'te-3';
        record.templateId = template.id;
        record.exerciseId = curl.id;
        record.exerciseOrder = 3;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });

    const templateSet = (
      id: string,
      templateExerciseId: string,
      setOrder: number,
      targetWeight: number,
      targetReps: number,
      restTimeAfter: number
    ) =>
      database.get<WorkoutTemplateSet>('workout_template_sets').create((record) => {
        record._raw.id = id;
        record.templateExerciseId = templateExerciseId;
        record.targetReps = targetReps;
        record.targetWeight = targetWeight;
        record.restTimeAfter = restTimeAfter;
        record.setOrder = setOrder;
        record.setType = 'normal';
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });

    await templateSet('ts-1', te1.id, 1, 60, 8, 90);
    await templateSet('ts-2', te1.id, 2, 60, 8, 90);
    await templateSet('ts-3', te1.id, 3, 60, 8, 90);
    await templateSet('ts-4', te2.id, 4, 40, 10, 60);
    await templateSet('ts-5', te2.id, 5, 40, 10, 60);
    await templateSet('ts-6', te3.id, 6, 15, 12, 45);

    await database.get<Schedule>('schedules').create((record) => {
      record._raw.id = 'schedule-1';
      record.templateId = template.id;
      record.dayOfWeek = 'Monday';
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });

    const plan = await database.get<WorkoutPlan>('workout_plans').create((record) => {
      record._raw.id = 'plan-1';
      record.name = 'PPL';
      record.cycleType = 'weekly';
      record.isArchived = false;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    await database.get<WorkoutPlanTemplate>('workout_plan_templates').create((record) => {
      record._raw.id = 'membership-1';
      record.planId = plan.id;
      record.templateId = template.id;
      record.weekDays = [0, 2];
      record.position = 0;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });

    return { template, te1, te2, te3, bench, row, curl };
  });
}

async function seedLog(
  logId: string,
  templateId: string | undefined,
  entries: {
    exerciseId: string;
    templateExerciseId?: string;
    notes?: string;
    sets: {
      weight: number;
      reps: number;
      setType?: string;
      restTimeAfter?: number;
      completionStatus?: 'planned' | 'performed' | 'skipped';
      prescriptionJson?: string;
    }[];
  }[]
) {
  return database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      record._raw.id = logId;
      record.templateId = templateId;
      record.workoutName = 'Day 1';
      record.startedAt = NOW;
      record.completedAt = NOW + 1_800_000;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    });
    let setOrder = 1;
    const logExercises: WorkoutLogExercise[] = [];
    for (const [index, entry] of entries.entries()) {
      const logExercise = await database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .create((record) => {
          record.workoutLogId = log.id;
          record.exerciseId = entry.exerciseId;
          record.templateExerciseId = entry.templateExerciseId;
          record.notes = entry.notes;
          record.exerciseOrder = index + 1;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      logExercises.push(logExercise);
      for (const set of entry.sets) {
        const order = setOrder++;
        await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
          record.logExerciseId = logExercise.id;
          record.weight = set.weight;
          record.reps = set.reps;
          record.setType = set.setType ?? 'normal';
          record.prescriptionJson = set.prescriptionJson;
          record.restTimeAfter = set.restTimeAfter ?? 90;
          record.completionStatus = set.completionStatus ?? 'performed';
          record.setOrder = order;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        });
      }
    }

    return { log, logExercises };
  });
}

beforeEach(resetDatabase);

describe('routine update from a finished workout', () => {
  it('offers an update with differences, then applies it in one transaction while keeping routine metadata', async () => {
    const { template } = await seedRoutine();
    const { log } = await seedLog('log-1', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [
          { weight: 85, reps: 5 },
          { weight: 85, reps: 5, setType: 'drop_set' },
          { weight: 80, reps: 6 },
        ],
      },
      {
        exerciseId: 'row',
        templateExerciseId: 'te-2',
        sets: [
          { weight: 50, reps: 10, restTimeAfter: 60 },
          { weight: 50, reps: 10, restTimeAfter: 60 },
          { weight: 45, reps: 12, restTimeAfter: 45 },
        ],
      },
      {
        exerciseId: 'squat',
        notes: 'Go deep',
        sets: [{ weight: 100, reps: 5, restTimeAfter: 120 }],
      },
    ]);

    const suggestion = await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id);
    expect(suggestion).not.toBeNull();
    expect(suggestion?.templateName).toBe('Day 1');
    expect(suggestion?.exerciseNames).toMatchObject({
      bench: 'Bench press',
      row: 'Row',
      curl: 'Curl',
      squat: 'Squat',
    });
    expect(suggestion?.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'setsAdded',
          exerciseId: 'row',
          templateExerciseId: 'te-2',
          count: 1,
        }),
        expect.objectContaining({
          kind: 'setTypeChanged',
          exerciseId: 'bench',
          setNumber: 2,
          from: 'normal',
          to: 'drop_set',
        }),
        expect.objectContaining({
          kind: 'exerciseRemoved',
          exerciseId: 'curl',
          templateExerciseId: 'te-3',
        }),
        expect.objectContaining({
          kind: 'exerciseAdded',
          exerciseId: 'squat',
        }),
      ])
    );
    expect(suggestion?.changes.some((change) => change.kind === 'orderChanged')).toBe(false);

    const writeSpy = jest.spyOn(database, 'write');
    const batchSpy = jest.spyOn(database, 'batch');
    const requestedAt = Date.now();
    try {
      const result = await WorkoutTemplateService.applyRoutineUpdateFromWorkout(log.id);
      expect(result).toEqual({ updated: true, templateId: 'template-1' });
      expect(writeSpy).toHaveBeenCalledTimes(1);
      expect(batchSpy).toHaveBeenCalledTimes(1);
    } finally {
      writeSpy.mockRestore();
      batchSpy.mockRestore();
    }

    const updatedTemplate = await database
      .get<WorkoutTemplate>('workout_templates')
      .find('template-1');
    expect(updatedTemplate).toMatchObject({
      name: 'Day 1',
      description: 'Push and pull',
      workoutInsightsType: 'algorithm',
      type: 'strength',
      icon: 'dumbbell',
      isArchived: false,
    });
    expect(updatedTemplate.deletedAt ?? null).toBeNull();
    expect(updatedTemplate.updatedAt).toBeGreaterThanOrEqual(requestedAt);

    const exercises = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(Q.where('template_id', 'template-1'), Q.sortBy('exercise_order', Q.asc))
      .fetch();
    const liveExercises = exercises.filter((exercise) => !exercise.deletedAt);
    const deletedExercises = exercises.filter((exercise) => exercise.deletedAt);
    expect(liveExercises.map((exercise) => exercise.exerciseId)).toEqual(['bench', 'row', 'squat']);
    expect(liveExercises[0].id).toBe('te-1');
    expect(liveExercises[0]).toMatchObject({
      notes: 'Pause at chest',
      groupId: 'group-1',
      progressionJson: expect.stringContaining('double_progression'),
      exerciseOrder: 1,
    });
    expect(liveExercises[1].id).toBe('te-2');
    expect(liveExercises[1]).toMatchObject({
      notes: 'Squeeze',
      groupId: 'group-1',
      exerciseOrder: 2,
    });
    expect(liveExercises[2]).toMatchObject({
      exerciseId: 'squat',
      notes: 'Go deep',
      exerciseOrder: 3,
    });
    expect(liveExercises[2].progressionJson ?? null).toBeNull();
    expect(deletedExercises.map((exercise) => exercise.id)).toEqual(['te-3']);
    const squatLogExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(Q.where('workout_log_id', log.id), Q.where('exercise_id', 'squat'))
      .fetch();
    expect(squatLogExercises[0].templateExerciseId).toBe(liveExercises[2].id);

    const allSets = await database.get<WorkoutTemplateSet>('workout_template_sets').query().fetch();
    const liveSets = allSets
      .filter((set) => !set.deletedAt)
      .sort((a, b) => a.setOrder - b.setOrder);
    const deletedSets = allSets.filter((set) => set.deletedAt);
    expect(deletedSets.map((set) => set.id)).toEqual(['ts-6']);
    expect(
      liveSets.map((set) => ({
        templateExerciseId: set.templateExerciseId,
        targetWeight: set.targetWeight,
        targetReps: set.targetReps,
        restTimeAfter: set.restTimeAfter,
        setOrder: set.setOrder,
        setType: set.setType,
      }))
    ).toEqual([
      {
        templateExerciseId: 'te-1',
        targetWeight: 60,
        targetReps: 8,
        restTimeAfter: 90,
        setOrder: 1,
        setType: 'normal',
      },
      {
        templateExerciseId: 'te-1',
        targetWeight: 60,
        targetReps: 8,
        restTimeAfter: 90,
        setOrder: 2,
        setType: 'drop_set',
      },
      {
        templateExerciseId: 'te-1',
        targetWeight: 60,
        targetReps: 8,
        restTimeAfter: 90,
        setOrder: 3,
        setType: 'normal',
      },
      {
        templateExerciseId: 'te-2',
        targetWeight: 40,
        targetReps: 10,
        restTimeAfter: 60,
        setOrder: 4,
        setType: 'normal',
      },
      {
        templateExerciseId: 'te-2',
        targetWeight: 40,
        targetReps: 10,
        restTimeAfter: 60,
        setOrder: 5,
        setType: 'normal',
      },
      {
        templateExerciseId: 'te-2',
        targetWeight: 45,
        targetReps: 12,
        restTimeAfter: 45,
        setOrder: 6,
        setType: 'normal',
      },
      {
        templateExerciseId: liveExercises[2].id,
        targetWeight: 100,
        targetReps: 5,
        restTimeAfter: 120,
        setOrder: 7,
        setType: 'normal',
      },
    ]);
    expect(liveSets.slice(0, 5).map((set) => set.id)).toEqual([
      'ts-1',
      'ts-2',
      'ts-3',
      'ts-4',
      'ts-5',
    ]);

    const schedules = await database.get<Schedule>('schedules').query().fetch();
    expect(schedules).toHaveLength(1);
    expect(schedules[0]).toMatchObject({ id: 'schedule-1', dayOfWeek: 'Monday' });
    expect(schedules[0].deletedAt ?? null).toBeNull();

    const memberships = await database
      .get<WorkoutPlanTemplate>('workout_plan_templates')
      .query()
      .fetch();
    expect(memberships).toHaveLength(1);
    expect(memberships[0]).toMatchObject({
      id: 'membership-1',
      planId: 'plan-1',
      templateId: 'template-1',
      weekDays: [0, 2],
    });
    expect(memberships[0].deletedAt ?? null).toBeNull();

    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id)).toBeNull();
    const second = await WorkoutTemplateService.applyRoutineUpdateFromWorkout(log.id);
    expect(second).toEqual({ updated: false, templateId: 'template-1' });
  });

  it('offers nothing when the workout matches the routine', async () => {
    const { template } = await seedRoutine();
    const { log } = await seedLog('log-1', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [
          { weight: 90, reps: 4 },
          { weight: 90, reps: 4 },
          { weight: 90, reps: 4 },
        ],
      },
      {
        exerciseId: 'row',
        templateExerciseId: 'te-2',
        sets: [
          { weight: 50, reps: 12 },
          { weight: 50, reps: 12 },
        ],
      },
      {
        exerciseId: 'curl',
        templateExerciseId: 'te-3',
        sets: [{ weight: 20, reps: 12 }],
      },
    ]);

    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id)).toBeNull();
  });

  it('offers nothing for a free workout or when the routine is archived or deleted', async () => {
    const { template } = await seedRoutine();
    await seedLog('free-log', undefined, [
      {
        exerciseId: 'bench',
        sets: [{ weight: 60, reps: 8 }],
      },
    ]);
    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion('free-log')).toBeNull();

    const changed = await seedLog('log-changed', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [{ weight: 60, reps: 8 }],
      },
    ]);
    await database.write(async () => {
      await template.update((record) => {
        record.isArchived = true;
      });
    });
    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion(changed.log.id)).toBeNull();
    expect(await WorkoutTemplateService.applyRoutineUpdateFromWorkout(changed.log.id)).toEqual({
      updated: false,
      templateId: null,
    });

    await database.write(async () => {
      await template.update((record) => {
        record.isArchived = false;
        record.deletedAt = NOW;
      });
    });
    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion(changed.log.id)).toBeNull();
  });

  it('ignores skipped sets, short-session omissions and app-dropped sets', async () => {
    const { template } = await seedRoutine();
    const { log } = await seedLog('log-1', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [
          { weight: 60, reps: 8 },
          { weight: 60, reps: 8, completionStatus: 'skipped', setType: 'drop_set' },
        ],
      },
    ]);
    await database.write(async () => {
      await log.update((record) => {
        record.sessionVariant = 'adaptive_10';
      });
    });

    expect(await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id)).toBeNull();
  });

  it('prefills the routine editor from a free workout without saving anything', async () => {
    await createExercise('bench', 'Bench press');
    await createExercise('plank', 'Plank', 'bodyweight');
    const { log } = await seedLog('free-log', undefined, [
      {
        exerciseId: 'bench',
        notes: 'Lift off with legs',
        sets: [
          { weight: 80, reps: 5, restTimeAfter: 120 },
          { weight: 80, reps: 5, restTimeAfter: 120, setType: 'drop_set' },
          { weight: 60, reps: 8, completionStatus: 'skipped' },
        ],
      },
      {
        exerciseId: 'plank',
        sets: [{ weight: 0, reps: 60, restTimeAfter: 45 }],
      },
    ]);

    const templatesBefore = await database
      .get<WorkoutTemplate>('workout_templates')
      .query()
      .fetch();
    const prefill = await WorkoutTemplateService.getWorkoutRoutinePrefill(log.id);

    expect(prefill).toMatchObject({
      title: 'Day 1',
      exercises: [
        {
          id: 'bench',
          name: 'Bench press',
          isBodyweight: false,
          restTimeAfter: 120,
          notes: 'Lift off with legs',
          sets: 2,
          reps: 5,
          weight: 80,
          progression: null,
          setRows: [
            { reps: 5, weightKg: 80, setType: 'normal' },
            { reps: 5, weightKg: 80, setType: 'drop_set' },
          ],
        },
        {
          id: 'plank',
          name: 'Plank',
          isBodyweight: true,
          restTimeAfter: 45,
          setRows: [{ reps: 60, weightKg: 0, setType: 'normal' }],
        },
      ],
    });
    const templatesAfter = await database.get<WorkoutTemplate>('workout_templates').query().fetch();
    expect(templatesAfter).toHaveLength(templatesBefore.length);
    expect(await WorkoutTemplateService.getWorkoutRoutinePrefill('missing-log')).toBeNull();
  });

  it('keeps duration and distance targets through load, editor rows and save', async () => {
    await database.write(async () => {
      const plank = await createExerciseInWriter('plank', 'Plank', 'bodyweight', 'duration');
      const walk = await createExerciseInWriter('walk', 'Walk', 'bodyweight', 'distance_duration');
      const legacy = await createExerciseInWriter('legacy', 'Legacy lift');
      const template = await database.get<WorkoutTemplate>('workout_templates').create((record) => {
        record._raw.id = 'template-targets';
        record.name = 'Timed';
        record.description = 'Hold and walk';
        record.workoutInsightsType = 'algorithm';
        record.type = 'strength';
        record.isArchived = false;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
      await database.get<WorkoutTemplateExercise>('workout_template_exercises').create((record) => {
        record._raw.id = 'te-plank';
        record.templateId = template.id;
        record.exerciseId = plank.id;
        record.notes = 'Hold steady';
        record.exerciseOrder = 1;
        record.groupId = 'group-core';
        record.progressionJson = JSON.stringify({
          type: 'double_progression',
          repMin: 8,
          repMax: 12,
        });
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
      await database.get<WorkoutTemplateExercise>('workout_template_exercises').create((record) => {
        record._raw.id = 'te-walk';
        record.templateId = template.id;
        record.exerciseId = walk.id;
        record.exerciseOrder = 2;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });
      await database.get<WorkoutTemplateExercise>('workout_template_exercises').create((record) => {
        record._raw.id = 'te-legacy';
        record.templateId = template.id;
        record.exerciseId = legacy.id;
        record.exerciseOrder = 3;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      });

      const makeSet = (
        id: string,
        templateExerciseId: string,
        setOrder: number,
        values: Partial<WorkoutTemplateSet>
      ) =>
        database.get<WorkoutTemplateSet>('workout_template_sets').create((record) => {
          record._raw.id = id;
          record.templateExerciseId = templateExerciseId;
          record.targetReps = 0;
          record.targetWeight = 0;
          record.restTimeAfter = 60;
          record.setOrder = setOrder;
          record.setType = 'normal';
          record.createdAt = NOW;
          record.updatedAt = NOW;
          if (values.targetReps !== undefined) {
            record.targetReps = values.targetReps;
          }

          if (values.targetWeight !== undefined) {
            record.targetWeight = values.targetWeight;
          }

          if (values.targetDurationS !== undefined) {
            record.targetDurationS = values.targetDurationS;
          }

          if (values.targetDistanceM !== undefined) {
            record.targetDistanceM = values.targetDistanceM;
          }

          if (values.restTimeAfter !== undefined) {
            record.restTimeAfter = values.restTimeAfter;
          }
        });
      await makeSet('ts-plank', 'te-plank', 1, { targetDurationS: 90, restTimeAfter: 45 });
      await makeSet('ts-walk', 'te-walk', 2, {
        targetDurationS: 600,
        targetDistanceM: 5000,
        restTimeAfter: 60,
      });
      await makeSet('ts-legacy', 'te-legacy', 3, {
        targetReps: 8,
        targetWeight: 15,
        targetDurationS: 120,
        targetDistanceM: 30,
        restTimeAfter: 90,
      });
    });

    const loaded = await WorkoutTemplateService.getTemplateWithDetails('template-targets');
    const ui = await WorkoutTemplateService.convertTemplateExercisesToUI(
      loaded.templateExercises,
      loaded.sets
    );
    expect(ui.map((exercise) => exercise.setRows)).toEqual([
      [{ reps: 0, weightKg: 0, setType: 'normal', durationS: 90 }],
      [{ reps: 0, weightKg: 0, setType: 'normal', durationS: 600, distanceM: 5000 }],
      [
        {
          reps: 8,
          weightKg: 15,
          setType: 'normal',
          durationS: 120,
          distanceM: 30,
        },
      ],
    ]);

    const formExercises = ui.map((item) => {
      const metadata = extractExerciseMetadata(item);
      return { ...metadata, id: item.id, name: item.label, setRows: ensureRows(metadata) };
    });
    const savedExercises = formExercises.map(({ name, ...exercise }) => ({
      ...exercise,
      label: name,
      setRows: toTemplateSetRows(exercise.setRows, exercise.trackingType),
    }));

    await WorkoutTemplateService.saveTemplate({
      templateId: loaded.template.id,
      name: 'Renamed timed',
      description: loaded.template.description ?? undefined,
      workoutInsightsType: loaded.template.workoutInsightsType,
      type: loaded.template.type,
      icon: loaded.template.icon ?? undefined,
      exercises: savedExercises,
      selectedDays: [],
      planIds: [],
    });

    const reloaded = await WorkoutTemplateService.getTemplateWithDetails('template-targets');
    expect(reloaded.template.name).toBe('Renamed timed');
    expect(
      reloaded.templateExercises.map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        notes: exercise.notes ?? undefined,
        groupId: exercise.groupId ?? undefined,
        progressionJson: exercise.progressionJson ?? undefined,
        exerciseOrder: exercise.exerciseOrder,
      }))
    ).toEqual([
      {
        id: 'te-plank',
        exerciseId: 'plank',
        notes: 'Hold steady',
        groupId: 'group-core',
        progressionJson: expect.stringContaining('double_progression'),
        exerciseOrder: 1,
      },
      {
        id: 'te-walk',
        exerciseId: 'walk',
        notes: undefined,
        groupId: undefined,
        progressionJson: undefined,
        exerciseOrder: 2,
      },
      {
        id: 'te-legacy',
        exerciseId: 'legacy',
        notes: undefined,
        groupId: undefined,
        progressionJson: undefined,
        exerciseOrder: 3,
      },
    ]);
    expect(
      reloaded.sets.map((set) => ({
        id: set.id,
        templateExerciseId: set.templateExerciseId,
        targetReps: set.targetReps,
        targetWeight: set.targetWeight,
        targetDurationS: set.targetDurationS ?? null,
        targetDistanceM: set.targetDistanceM ?? null,
        restTimeAfter: set.restTimeAfter,
        setOrder: set.setOrder,
        setType: set.setType,
      }))
    ).toEqual([
      {
        id: 'ts-plank',
        templateExerciseId: 'te-plank',
        targetReps: 0,
        targetWeight: 0,
        targetDurationS: 90,
        targetDistanceM: null,
        restTimeAfter: 45,
        setOrder: 1,
        setType: 'normal',
      },
      {
        id: 'ts-walk',
        templateExerciseId: 'te-walk',
        targetReps: 0,
        targetWeight: 0,
        targetDurationS: 600,
        targetDistanceM: 5000,
        restTimeAfter: 60,
        setOrder: 2,
        setType: 'normal',
      },
      {
        id: 'ts-legacy',
        templateExerciseId: 'te-legacy',
        targetReps: 8,
        targetWeight: 15,
        targetDurationS: 120,
        targetDistanceM: 30,
        restTimeAfter: 90,
        setOrder: 3,
        setType: 'normal',
      },
    ]);
  });

  it('ignores a button warm-up while applying a removed set and keeps routine metadata', async () => {
    const { template } = await seedRoutine();
    const { log } = await seedLog('log-warm-remove', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [
          {
            weight: 20,
            reps: 5,
            setType: 'warmup',
            restTimeAfter: 90,
            prescriptionJson: buttonWarmupPrescription,
          },
          { weight: 60, reps: 8, restTimeAfter: 90 },
          { weight: 60, reps: 8, restTimeAfter: 90 },
        ],
      },
      {
        exerciseId: 'row',
        templateExerciseId: 'te-2',
        sets: [
          { weight: 40, reps: 10, restTimeAfter: 60 },
          { weight: 40, reps: 10, restTimeAfter: 60 },
        ],
      },
      {
        exerciseId: 'curl',
        templateExerciseId: 'te-3',
        sets: [{ weight: 15, reps: 12, restTimeAfter: 45 }],
      },
    ]);

    const suggestion = await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id);
    expect(suggestion?.changes).toEqual([
      expect.objectContaining({
        kind: 'setsRemoved',
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        count: 1,
      }),
    ]);
    expect(suggestion?.changes.some((change) => change.kind === 'setTypeChanged')).toBe(false);

    expect(await WorkoutTemplateService.applyRoutineUpdateFromWorkout(log.id)).toEqual({
      updated: true,
      templateId: 'template-1',
    });

    const allSets = await database.get<WorkoutTemplateSet>('workout_template_sets').query().fetch();
    const liveSets = allSets
      .filter((set) => !set.deletedAt)
      .sort((a, b) => a.setOrder - b.setOrder);
    expect(allSets.filter((set) => set.deletedAt).map((set) => set.id)).toEqual(['ts-3']);
    expect(
      liveSets.map((set) => ({
        id: set.id,
        templateExerciseId: set.templateExerciseId,
        setType: set.setType,
        restTimeAfter: set.restTimeAfter,
        targetWeight: set.targetWeight,
        targetReps: set.targetReps,
      }))
    ).toEqual([
      {
        id: 'ts-1',
        templateExerciseId: 'te-1',
        setType: 'normal',
        restTimeAfter: 90,
        targetWeight: 60,
        targetReps: 8,
      },
      {
        id: 'ts-2',
        templateExerciseId: 'te-1',
        setType: 'normal',
        restTimeAfter: 90,
        targetWeight: 60,
        targetReps: 8,
      },
      {
        id: 'ts-4',
        templateExerciseId: 'te-2',
        setType: 'normal',
        restTimeAfter: 60,
        targetWeight: 40,
        targetReps: 10,
      },
      {
        id: 'ts-5',
        templateExerciseId: 'te-2',
        setType: 'normal',
        restTimeAfter: 60,
        targetWeight: 40,
        targetReps: 10,
      },
      {
        id: 'ts-6',
        templateExerciseId: 'te-3',
        setType: 'normal',
        restTimeAfter: 45,
        targetWeight: 15,
        targetReps: 12,
      },
    ]);

    const exercises = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(Q.where('template_id', 'template-1'), Q.sortBy('exercise_order', Q.asc))
      .fetch();
    expect(exercises.map((exercise) => exercise.id)).toEqual(['te-1', 'te-2', 'te-3']);
    expect(exercises[0]).toMatchObject({
      notes: 'Pause at chest',
      groupId: 'group-1',
      progressionJson: expect.stringContaining('double_progression'),
    });
    expect(exercises[1]).toMatchObject({ notes: 'Squeeze', groupId: 'group-1' });
    const schedules = await database.get<Schedule>('schedules').query().fetch();
    expect(schedules.filter((schedule) => !schedule.deletedAt)).toHaveLength(1);
    const memberships = await database
      .get<WorkoutPlanTemplate>('workout_plan_templates')
      .query()
      .fetch();
    expect(memberships.filter((membership) => !membership.deletedAt)).toHaveLength(1);
  });

  it('ignores button warm-ups when the routine already has warm-ups and still applies other changes', async () => {
    const { template } = await seedRoutine();
    await database.write(async () => {
      const warmup = await database.get<WorkoutTemplateSet>('workout_template_sets').find('ts-1');
      await warmup.update((record) => {
        record.setType = 'warmup';
        record.targetWeight = 40;
        record.targetReps = 10;
      });
    });
    const { log } = await seedLog('log-warm-existing', template.id, [
      {
        exerciseId: 'bench',
        templateExerciseId: 'te-1',
        sets: [
          {
            weight: 20,
            reps: 5,
            setType: 'warmup',
            restTimeAfter: 90,
            prescriptionJson: buttonWarmupPrescription,
          },
          { weight: 40, reps: 10, setType: 'warmup', restTimeAfter: 90 },
          { weight: 60, reps: 8, restTimeAfter: 90 },
          { weight: 60, reps: 8, restTimeAfter: 90 },
        ],
      },
      {
        exerciseId: 'row',
        templateExerciseId: 'te-2',
        sets: [
          { weight: 40, reps: 10, restTimeAfter: 60 },
          { weight: 40, reps: 10, restTimeAfter: 60 },
          { weight: 45, reps: 10, restTimeAfter: 60 },
        ],
      },
      {
        exerciseId: 'curl',
        templateExerciseId: 'te-3',
        sets: [{ weight: 15, reps: 12, restTimeAfter: 45 }],
      },
    ]);

    const suggestion = await WorkoutTemplateService.getRoutineUpdateSuggestion(log.id);
    expect(suggestion?.changes).toEqual([
      expect.objectContaining({
        kind: 'setsAdded',
        exerciseId: 'row',
        templateExerciseId: 'te-2',
        count: 1,
      }),
    ]);

    expect(await WorkoutTemplateService.applyRoutineUpdateFromWorkout(log.id)).toEqual({
      updated: true,
      templateId: 'template-1',
    });

    const allSets = await database.get<WorkoutTemplateSet>('workout_template_sets').query().fetch();
    const liveSets = allSets
      .filter((set) => !set.deletedAt)
      .sort((a, b) => a.setOrder - b.setOrder);
    const benchSets = liveSets.filter((set) => set.templateExerciseId === 'te-1');
    expect(
      benchSets.map((set) => ({
        id: set.id,
        setType: set.setType,
        targetWeight: set.targetWeight,
        targetReps: set.targetReps,
        restTimeAfter: set.restTimeAfter,
      }))
    ).toEqual([
      { id: 'ts-1', setType: 'warmup', targetWeight: 40, targetReps: 10, restTimeAfter: 90 },
      { id: 'ts-2', setType: 'normal', targetWeight: 60, targetReps: 8, restTimeAfter: 90 },
      { id: 'ts-3', setType: 'normal', targetWeight: 60, targetReps: 8, restTimeAfter: 90 },
    ]);
    expect(liveSets.filter((set) => set.templateExerciseId === 'te-2')).toHaveLength(3);
    expect(liveSets.filter((set) => set.templateExerciseId === 'te-1')).toHaveLength(3);
    const exercises = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(Q.where('template_id', 'template-1'), Q.sortBy('exercise_order', Q.asc))
      .fetch();
    expect(exercises[0]).toMatchObject({
      notes: 'Pause at chest',
      groupId: 'group-1',
      progressionJson: expect.stringContaining('double_progression'),
    });
    const schedules = await database.get<Schedule>('schedules').query().fetch();
    expect(schedules.filter((schedule) => !schedule.deletedAt)).toHaveLength(1);
    const memberships = await database
      .get<WorkoutPlanTemplate>('workout_plan_templates')
      .query()
      .fetch();
    expect(memberships.filter((membership) => !membership.deletedAt)).toHaveLength(1);
  });

  it('keeps imported times and distances when reloading the stored routine sets', async () => {
    await database.write(async () => {
      await createExerciseInWriter('plank-import', 'Plank', 'bodyweight', 'duration');
      await createExerciseInWriter('walk-import', 'Walk', 'bodyweight', 'distance_duration');
    });

    const result = await WorkoutTemplateService.createWorkoutsFromJsonTemplate({
      title: 'Imported timed',
      dayNames: { '1': 'Day A' },
      exercises: [
        {
          exerciseId: 'plank-import',
          day: 1,
          sets: 2,
          reps: 0,
          trackingType: 'duration',
          setTargets: [{ durationS: 60 }, { durationS: 90 }],
        },
        {
          exerciseId: 'walk-import',
          day: 1,
          sets: 1,
          reps: 0,
          trackingType: 'distance_duration',
          setTargets: [{ durationS: 600, distanceM: 5000 }],
        },
      ],
    });

    expect(result.templates).toHaveLength(1);
    const loaded = await WorkoutTemplateService.getTemplateWithDetails(result.templates[0].id);
    const exerciseIdByTemplateExercise = new Map(
      loaded.templateExercises.map((exercise) => [exercise.id, exercise.exerciseId])
    );
    expect(
      [...loaded.sets]
        .sort((a, b) => a.setOrder - b.setOrder)
        .map((set) => ({
          exerciseId: exerciseIdByTemplateExercise.get(set.templateExerciseId),
          targetReps: set.targetReps,
          targetWeight: set.targetWeight,
          targetDurationS: set.targetDurationS ?? null,
          targetDistanceM: set.targetDistanceM ?? null,
        }))
    ).toEqual([
      {
        exerciseId: 'plank-import',
        targetReps: 0,
        targetWeight: 0,
        targetDurationS: 60,
        targetDistanceM: null,
      },
      {
        exerciseId: 'plank-import',
        targetReps: 0,
        targetWeight: 0,
        targetDurationS: 90,
        targetDistanceM: null,
      },
      {
        exerciseId: 'walk-import',
        targetReps: 0,
        targetWeight: 0,
        targetDurationS: 600,
        targetDistanceM: 5000,
      },
    ]);
  });
});
