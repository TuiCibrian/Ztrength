import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { TrainingProfileRepository } from '@/database/repositories/TrainingProfileRepository';
import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import { PastWorkoutService } from '@/database/services/PastWorkoutService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { writeWorkoutToHealthConnect } from '@/services/healthConnectWorkout';
import { replanTrainingNotifications } from '@/services/notificationReplan';
import {
  getActiveWorkoutLogId,
  clearActiveWorkoutLogId,
  setActiveWorkoutLogId,
} from '@/utils/activeWorkoutStorage';
import { localDayStartMs } from '@/utils/calendarDate';
import { collectExerciseRecords } from '@/utils/trainingStats/records';
import { monthReport } from '@/utils/trainingStats/monthReport';
import { workoutDay } from '@/utils/trainingStats/day';
import { calculateWorkoutVolume } from '@/utils/workoutCalculator';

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

jest.mock('@/services/healthConnectWorkout', () => ({
  writeWorkoutToHealthConnect: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/notificationReplan', () => ({
  replanTrainingNotifications: jest.fn(),
}));

jest.mock('@/utils/activeWorkoutStorage', () => ({
  getActiveWorkoutLogId: jest.fn().mockResolvedValue(null),
  setActiveWorkoutLogId: jest.fn().mockResolvedValue(undefined),
  clearActiveWorkoutLogId: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getUnits: jest.fn().mockResolvedValue('metric'),
  },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(80),
  },
}));

jest.mock('@/database/services/workoutEnergyProfile', () => ({
  loadWorkoutEnergyProfile: jest.fn().mockResolvedValue({
    weightKg: 80,
    heightCm: 180,
    gender: 'male',
  }),
}));

jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {
    getCountBothExerciseIds: jest.fn().mockResolvedValue(new Set<string>()),
    getResolvers: jest.fn().mockResolvedValue({
      unitsFor: () => 'metric',
      repCeilingFor: () => 25,
    }),
    getWeightUnitsResolver: jest.fn().mockResolvedValue(() => 'metric'),
  },
}));

const mockHealth = writeWorkoutToHealthConnect as jest.Mock;
const mockActiveId = getActiveWorkoutLogId as jest.Mock;
const mockSetActive = setActiveWorkoutLogId as jest.Mock;
const mockClearActive = clearActiveWorkoutLogId as jest.Mock;

const PAST_NOW = new Date(2027, 5, 1, 12, 0).getTime();

async function addExercise(
  options: {
    id?: string;
    name?: string;
    trackingType?: 'weight_reps' | 'duration' | 'distance_duration' | 'reps_only';
    equipmentType?: 'barbell' | 'dumbbell' | 'bodyweight' | 'machine';
    muscleGroup?: 'chest' | 'legs' | 'back';
  } = {}
): Promise<Exercise> {
  return database.write(() =>
    database.get<Exercise>('exercises').create((record) => {
      if (options.id) {
        Object.assign(record._raw, { id: options.id });
      }
      record.name = options.name ?? 'Bench Press';
      record.description = '';
      record.muscleGroup = (options.muscleGroup ?? 'chest') as Exercise['muscleGroup'];
      record.equipmentType = (options.equipmentType ?? 'barbell') as Exercise['equipmentType'];
      record.mechanicType = 'compound';
      record.trackingType = options.trackingType ?? 'weight_reps';
      record.loadMultiplier = 1;
      record.source = 'user';
      record.createdAt = 1;
      record.updatedAt = 1;
    })
  );
}

async function addLog(options: {
  id: string;
  name: string;
  startedAt: number;
  completedAt?: number | null;
  exerciseId?: string;
  weight?: number;
  reps?: number;
  type?: string;
}) {
  await database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      Object.assign(record._raw, { id: options.id });
      record.workoutName = options.name;
      record.type = options.type ?? 'strength';
      record.startedAt = options.startedAt;
      record.completedAt = options.completedAt ?? undefined;
      record.timezone = '+00:00';
      record.createdAt = options.startedAt;
      record.updatedAt = options.startedAt;
    });
    if (!options.exerciseId) {
      return;
    }
    const logExercise = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .create((record) => {
        record.workoutLogId = log.id;
        record.exerciseId = options.exerciseId!;
        record.exerciseOrder = 0;
        record.createdAt = options.startedAt;
        record.updatedAt = options.startedAt;
      });
    await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
      record.logExerciseId = logExercise.id;
      record.weight = options.weight ?? 0;
      record.reps = options.reps ?? 0;
      record.partials = 0;
      record.restTimeAfter = 60;
      record.repsInReserve = 0;
      record.rirRecorded = false;
      record.completionStatus = 'performed';
      record.setType = 'normal';
      record.setOrder = 1;
      record.createdAt = options.startedAt;
      record.updatedAt = options.startedAt;
    });
  });
}

async function getWorkoutSets(workoutLogId: string) {
  const log = await database.get<WorkoutLog>('workout_logs').find(workoutLogId);
  const logExercises = await database
    .get<WorkoutLogExercise>('workout_log_exercises')
    .query(Q.where('workout_log_id', workoutLogId))
    .fetch();
  const sets =
    logExercises.length > 0
      ? await database
          .get<WorkoutLogSet>('workout_log_sets')
          .query(Q.where('log_exercise_id', Q.oneOf(logExercises.map((row) => row.id))))
          .fetch()
      : [];
  return { log, logExercises, sets };
}

function saveInput(
  overrides: Partial<Parameters<typeof PastWorkoutService.savePastWorkout>[0]> = {}
): Parameters<typeof PastWorkoutService.savePastWorkout>[0] {
  return {
    day: new Date(2025, 11, 1),
    startMinutes: 18 * 60,
    durationMinutes: 60,
    workoutName: 'Past session',
    type: 'strength',
    exercises: [],
    now: PAST_NOW,
    ...overrides,
  };
}

jest.setTimeout(30000);

afterAll(() => {
  const adapter = database.adapter.underlyingAdapter as unknown as {
    _dispatcher: { _worker: { _bridge: { driver: { loki: { close: () => void } } } } };
  };
  adapter._dispatcher._worker._bridge.driver.loki.close();
});

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
  mockHealth.mockReset().mockResolvedValue(undefined);
  mockActiveId.mockReset().mockResolvedValue(null);
  mockSetActive.mockClear();
  mockClearActive.mockClear();
});

describe('PastWorkoutService', () => {
  it('saves a finished workout with performed sets in one batch at its real date', async () => {
    jest.mocked(replanTrainingNotifications).mockClear();
    const bench = await addExercise();
    const plank = await addExercise({ name: 'Plank', trackingType: 'duration' });
    const batchSpy = jest.spyOn(database, 'batch');

    const result = await PastWorkoutService.savePastWorkout(
      saveInput({
        workoutName: 'Old leg day',
        templateId: 'template-1',
        exercises: [
          {
            exerciseId: bench.id,
            templateExerciseId: 'te-1',
            notes: 'Pause at chest',
            sets: [
              {
                weightKg: 40,
                reps: 10,
                setType: 'warmup',
                repsInReserve: 0,
                rirRecorded: false,
              },
              {
                weightKg: 100,
                reps: 5,
                partials: 1,
                restTimeAfter: 120,
                repsInReserve: 2,
                rirRecorded: true,
              },
            ],
          },
          {
            exerciseId: plank.id,
            sets: [{ weightKg: 0, reps: 0, durationS: 60, repsInReserve: 0, rirRecorded: false }],
          },
        ],
      })
    );

    expect(batchSpy).toHaveBeenCalledTimes(1);
    batchSpy.mockRestore();
    expect(replanTrainingNotifications).toHaveBeenCalledTimes(1);

    const expectedStart = new Date(2025, 11, 1, 18, 0, 0, 0).getTime();
    expect(result.startedAt).toBe(expectedStart);
    expect(result.completedAt).toBe(expectedStart + 60 * 60_000);
    const expectedVolume = calculateWorkoutVolume(
      [
        {
          exercise: { equipmentType: 'barbell', trackingType: 'weight_reps' },
          sets: [{ weight: 100, reps: 5, repsInReserve: 2 }],
        },
      ],
      80
    );
    expect(expectedVolume).toBeGreaterThan(0);

    const { log, logExercises, sets } = await getWorkoutSets(result.workoutLogId);
    expect(log.workoutName).toBe('Old leg day');
    expect(log.templateId).toBe('template-1');
    expect(log.startedAt).toBe(expectedStart);
    expect(log.completedAt).toBe(expectedStart + 60 * 60_000);
    expect(log.totalVolume).toBe(expectedVolume);
    expect(log.createdAt).toBe(PAST_NOW);
    expect(logExercises).toHaveLength(2);
    expect(logExercises.every((row) => !row.progressionJson)).toBe(true);
    const benchLogExercise = logExercises.find((row) => row.exerciseId === bench.id)!;
    const plankLogExercise = logExercises.find((row) => row.exerciseId === plank.id)!;
    expect(benchLogExercise.templateExerciseId).toBe('te-1');
    expect(benchLogExercise.notes).toBe('Pause at chest');
    expect(benchLogExercise.exerciseOrder).toBe(0);
    expect(plankLogExercise.exerciseOrder).toBe(1);
    expect(sets).toHaveLength(3);
    expect(sets.map((row) => row.setOrder).sort((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(sets.every((row) => row.completionStatus === 'performed')).toBe(true);
    expect(sets.every((row) => !row.prescriptionJson && !row.adjustmentJson)).toBe(true);

    const benchSets = sets
      .filter((row) => row.logExerciseId === benchLogExercise.id)
      .sort((a, b) => a.setOrder - b.setOrder);
    expect(benchSets[0].setType).toBe('warmup');
    expect(benchSets[0].weight).toBe(40);
    expect(benchSets[1].weight).toBe(100);
    expect(benchSets[1].reps).toBe(5);
    expect(benchSets[1].partials).toBe(1);
    expect(benchSets[1].restTimeAfter).toBe(120);
    expect(benchSets[1].repsInReserve).toBe(2);
    expect(benchSets[1].rirRecorded).toBe(true);

    const plankSet = sets.find((row) => row.logExerciseId === plankLogExercise.id)!;
    expect(plankSet.reps).toBe(0);
    expect(plankSet.weight).toBe(0);
    expect(plankSet.durationS).toBe(60);

    expect(mockHealth).toHaveBeenCalledTimes(1);
    expect(mockHealth.mock.calls[0]).toHaveLength(1);
    expect(mockHealth).toHaveBeenCalledWith(
      expect.objectContaining({
        startedAt: expectedStart,
        completedAt: expectedStart + 60 * 60_000,
        activeDurationMs: 60 * 60_000,
        totalVolume: expectedVolume,
        workoutType: 'strength',
      })
    );
    expect(mockSetActive).not.toHaveBeenCalled();
    expect(mockClearActive).not.toHaveBeenCalled();
  });

  it('stores the Health Connect id returned for the saved log', async () => {
    const bench = await addExercise();
    mockHealth.mockResolvedValueOnce('hc-42');
    const result = await PastWorkoutService.savePastWorkout(
      saveInput({
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 80, reps: 5, repsInReserve: 0 }] }],
      })
    );

    expect(result.externalId).toBe('hc-42');
    const { log } = await getWorkoutSets(result.workoutLogId);
    expect(log.externalId).toBe('hc-42');
  });

  it('rejects future times and overlapping active workouts without touching them', async () => {
    const bench = await addExercise();
    const now = new Date(2026, 11, 31, 12, 0).getTime();
    const activeStart = now - 30 * 60_000;
    await addLog({
      id: 'active-log',
      name: 'Active workout',
      startedAt: activeStart,
      completedAt: null,
    });
    mockActiveId.mockResolvedValue('active-log');

    const today = new Date(2026, 11, 31);
    await expect(
      PastWorkoutService.savePastWorkout(
        saveInput({
          day: today,
          startMinutes: 11 * 60 + 15,
          durationMinutes: 30,
          now,
          exercises: [
            { exerciseId: bench.id, sets: [{ weightKg: 80, reps: 5, repsInReserve: 0 }] },
          ],
        })
      )
    ).rejects.toMatchObject({ code: 'overlaps-active' });

    const active = await database.get<WorkoutLog>('workout_logs').find('active-log');
    expect(active.completedAt).toBeNull();
    expect(active.workoutName).toBe('Active workout');
    expect(mockSetActive).not.toHaveBeenCalled();
    expect(mockClearActive).not.toHaveBeenCalled();

    await expect(
      PastWorkoutService.savePastWorkout(
        saveInput({
          day: new Date(2027, 0, 2),
          startMinutes: 9 * 60,
          durationMinutes: 30,
          now,
          exercises: [
            { exerciseId: bench.id, sets: [{ weightKg: 80, reps: 5, repsInReserve: 0 }] },
          ],
        })
      )
    ).rejects.toMatchObject({ code: 'future' });

    expect(await database.get<WorkoutLog>('workout_logs').query().fetch()).toHaveLength(1);
  });

  it('allows a workout before the active one and leaves the active log untouched', async () => {
    const bench = await addExercise();
    const now = new Date(2026, 11, 31, 12, 0).getTime();
    const activeStart = now - 10 * 60_000;
    await addLog({
      id: 'active-log',
      name: 'Active workout',
      startedAt: activeStart,
      completedAt: null,
    });
    mockActiveId.mockResolvedValue('active-log');

    const result = await PastWorkoutService.savePastWorkout(
      saveInput({
        day: new Date(2026, 11, 31),
        startMinutes: 11 * 60,
        durationMinutes: 30,
        now,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 80, reps: 5, repsInReserve: 0 }] }],
      })
    );

    expect(result.completedAt).toBeLessThan(activeStart);
    const active = await database.get<WorkoutLog>('workout_logs').find('active-log');
    expect(active.completedAt).toBeNull();
    expect(mockSetActive).not.toHaveBeenCalled();
    expect(mockClearActive).not.toHaveBeenCalled();
  });

  it('allows two workouts on one day and reports overlaps as warnings without blocking', async () => {
    const bench = await addExercise();
    await PastWorkoutService.savePastWorkout(
      saveInput({
        startMinutes: 10 * 60,
        durationMinutes: 60,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 80, reps: 5, repsInReserve: 0 }] }],
      })
    );

    const check = await PastWorkoutService.checkTiming({
      day: new Date(2025, 11, 1),
      startMinutes: 10 * 60 + 30,
      durationMinutes: 60,
      now: PAST_NOW,
    });
    expect(check.overlappingWorkouts).toHaveLength(1);

    const result = await PastWorkoutService.savePastWorkout(
      saveInput({
        startMinutes: 10 * 60 + 30,
        durationMinutes: 60,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 85, reps: 5, repsInReserve: 0 }] }],
      })
    );

    const { log } = await getWorkoutSets(result.workoutLogId);
    expect(log.totalVolume).toBe(
      calculateWorkoutVolume(
        [
          {
            exercise: { equipmentType: 'barbell', trackingType: 'weight_reps' },
            sets: [{ weight: 85, reps: 5, repsInReserve: 0 }],
          },
        ],
        80
      )
    );
    expect(await database.get<WorkoutLog>('workout_logs').query().fetch()).toHaveLength(2);
  });

  it('takes its date in statistics, records, calendar, streak and month report', async () => {
    const bench = await addExercise();
    const baseline = await PastWorkoutService.savePastWorkout(
      saveInput({
        day: new Date(2025, 10, 1),
        startMinutes: 10 * 60,
        durationMinutes: 60,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 90, reps: 5, repsInReserve: 0 }] }],
      })
    );
    const newer = await PastWorkoutService.savePastWorkout(
      saveInput({
        day: new Date(2025, 11, 20),
        startMinutes: 10 * 60,
        durationMinutes: 60,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 100, reps: 5, repsInReserve: 0 }] }],
      })
    );

    const newerBefore = await database.get<WorkoutLog>('workout_logs').find(newer.workoutLogId);
    expect(await WorkoutAnalytics.detectPersonalRecords(newerBefore, 80)).not.toEqual([]);

    const older = await PastWorkoutService.savePastWorkout(
      saveInput({
        day: new Date(2025, 11, 1),
        startMinutes: 10 * 60,
        durationMinutes: 60,
        exercises: [{ exerciseId: bench.id, sets: [{ weightKg: 120, reps: 5, repsInReserve: 0 }] }],
      })
    );

    const newerAfter = await database.get<WorkoutLog>('workout_logs').find(newer.workoutLogId);
    expect(await WorkoutAnalytics.detectPersonalRecords(newerAfter, 80)).toEqual([]);

    const dataset = await TrainingStatsRepository.loadAll();
    const olderStats = dataset.workouts.find((workout) => workout.id === older.workoutLogId)!;
    const expectedDay = localDayStartMs(new Date(2025, 11, 1));
    expect(workoutDay(olderStats)).toBe(expectedDay);

    const records = collectExerciseRecords(dataset.workouts, {
      bodyWeightKg: dataset.bodyWeightKg,
      countBothExerciseIds: dataset.countBothExerciseIds,
    }).get(bench.id);
    expect(records?.some((record) => record.workoutId === older.workoutLogId)).toBe(true);
    expect(records?.some((record) => record.workoutId === newer.workoutLogId)).toBe(false);
    expect(records?.some((record) => record.workoutId === baseline.workoutLogId)).toBe(false);

    const report = monthReport({
      workouts: dataset.workouts,
      month: new Date(2025, 11, 1).getTime(),
      today: new Date(2027, 0, 1).getTime(),
      weekStartsOn: 1,
      context: {
        bodyWeightKg: dataset.bodyWeightKg,
        countBothExerciseIds: dataset.countBothExerciseIds,
      },
    });
    expect(report.totals.workouts).toBe(2);
    expect(report.trainedDays).toContain(expectedDay);
    expect(report.records.some((record) => record.workoutId === older.workoutLogId)).toBe(true);

    const profileWorkouts = await TrainingProfileRepository.fetchWorkouts();
    const olderProfile = profileWorkouts.find((workout) => workout.id === older.workoutLogId)!;
    expect(olderProfile.day).toBe(expectedDay);
    expect(olderProfile.volumeKg).toBe(600);
  });

  it('keeps count-both only in shown volume, never in stored total volume', async () => {
    const dumbbell = await addExercise({
      name: 'Dumbbell press',
      equipmentType: 'dumbbell',
    });
    const result = await PastWorkoutService.savePastWorkout(
      saveInput({
        exercises: [
          {
            exerciseId: dumbbell.id,
            sets: [
              { weightKg: 20, reps: 10, repsInReserve: 0 },
              { weightKg: 20, reps: 10, repsInReserve: 0 },
            ],
          },
        ],
      })
    );

    const { log } = await getWorkoutSets(result.workoutLogId);
    const expectedStored = calculateWorkoutVolume(
      [
        {
          exercise: { equipmentType: 'dumbbell', trackingType: 'weight_reps' },
          sets: [
            { weight: 20, reps: 10, repsInReserve: 0 },
            { weight: 20, reps: 10, repsInReserve: 0 },
          ],
        },
      ],
      80
    );
    expect(log.totalVolume).toBe(expectedStored);
    expect(log.totalVolume).not.toBe(400);
    expect(log.totalVolume).not.toBe(800);
    const storedOnly = await TrainingStatsRepository.fetchShownVolumesForLogs(
      [{ id: result.workoutLogId }],
      80,
      new Set()
    );
    const withCountBoth = await TrainingStatsRepository.fetchShownVolumesForLogs(
      [{ id: result.workoutLogId }],
      80,
      new Set([dumbbell.id])
    );
    expect(storedOnly.get(result.workoutLogId)).toBe(400);
    expect(withCountBoth.get(result.workoutLogId)).toBe(800);

    const template = database.get<WorkoutTemplate>('workout_templates').prepareCreate((record) => {
      record.name = 'Dumbbell day';
      record.isArchived = false;
      record.createdAt = 1;
      record.updatedAt = 1;
    });
    const templateExercise = database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .prepareCreate((record) => {
        record.templateId = template.id;
        record.exerciseId = dumbbell.id;
        record.exerciseOrder = 0;
        record.progressionJson = JSON.stringify({
          type: 'double_progression',
          repMin: 8,
          repMax: 12,
        });
        record.createdAt = 1;
        record.updatedAt = 1;
      });
    const templateSet = database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .prepareCreate((record) => {
        record.templateExerciseId = templateExercise.id;
        record.targetReps = 12;
        record.targetWeight = 30;
        record.setOrder = 1;
        record.setType = 'normal';
        record.createdAt = 1;
        record.updatedAt = 1;
      });
    await database.write(() => database.batch(template, templateExercise, templateSet));

    const routineDraft = await PastWorkoutService.buildDraftFromTemplate(template.id);
    expect(routineDraft.exercises[0].sets[0].weightKg).toBe(30);
    expect(routineDraft.exercises[0].sets[0].reps).toBe(12);
    expect(routineDraft.exercises[0].sets[0].rirRecorded).toBe(false);

    const savedFromRoutine = await PastWorkoutService.savePastWorkout(
      saveInput({
        templateId: template.id,
        workoutName: routineDraft.workoutName,
        exercises: routineDraft.exercises.map((exercise) => ({
          exerciseId: exercise.exerciseId,
          templateExerciseId: exercise.templateExerciseId,
          sets: exercise.sets,
        })),
      })
    );
    const routineWorkout = await getWorkoutSets(savedFromRoutine.workoutLogId);
    expect(routineWorkout.logExercises[0].progressionJson).toBeFalsy();
    expect(routineWorkout.log.totalVolume).toBe(
      calculateWorkoutVolume(
        [
          {
            exercise: { equipmentType: 'dumbbell', trackingType: 'weight_reps' },
            sets: [{ weight: 30, reps: 12, repsInReserve: 0 }],
          },
        ],
        80
      )
    );
  });

  it('repeats a previous workout with the same performed sets and skips skipped sets', async () => {
    const bench = await addExercise();
    const first = await PastWorkoutService.savePastWorkout(
      saveInput({
        workoutName: 'Push',
        exercises: [
          {
            exerciseId: bench.id,
            sets: [
              {
                weightKg: 100,
                reps: 5,
                partials: 1,
                restTimeAfter: 90,
                repsInReserve: 2,
                rirRecorded: true,
                setNote: 'Paused',
              },
              { weightKg: 80, reps: 8, repsInReserve: 0, setType: 'warmup' },
            ],
          },
        ],
      })
    );

    const draft = await PastWorkoutService.buildDraftFromWorkout(first.workoutLogId);
    expect(draft.workoutName).toBe('Push');
    expect(draft.source).toBe('workout');
    expect(draft.exercises[0].sets.map((set) => [set.weightKg, set.reps, set.setType])).toEqual([
      [100, 5, 'normal'],
      [80, 8, 'warmup'],
    ]);
    expect(draft.exercises[0].sets[0].repsInReserve).toBe(2);
    expect(draft.exercises[0].sets[0].rirRecorded).toBe(true);

    const candidates = await PastWorkoutService.listRepeatCandidates();
    expect(candidates.map((candidate) => candidate.id)).toContain(first.workoutLogId);

    const added = await PastWorkoutService.buildExerciseDrafts([bench.id]);
    expect(added).toHaveLength(1);
    expect(added[0].sets).toHaveLength(1);
    expect(added[0].sets[0].reps).toBe(10);
  });
});
