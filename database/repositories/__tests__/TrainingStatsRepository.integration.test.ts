import { Q } from '@nozbe/watermelondb';

import type Exercise from '@/database/models/Exercise';
import type ExerciseMuscle from '@/database/models/ExerciseMuscle';
import type Muscle from '@/database/models/Muscle';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { database } from '@/database/database-instance';
import { TrainingProfileRepository } from '@/database/repositories/TrainingProfileRepository';
import { TrainingStatsRepository } from '@/database/repositories/TrainingStatsRepository';
import { ExerciseService } from '@/database/services/ExerciseService';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { sessionTotals } from '@/components/workout/session/sessionModel';
import { exerciseStats } from '@/utils/trainingStats/exercise';
import {
  muscleExerciseBreakdown,
  muscleGroupStats,
  muscleSlugStats,
} from '@/utils/trainingStats/muscles';
import { shownVolumeKg, shownWorkoutVolumeKg } from '@/utils/trainingStats/volume';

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

jest.mock('@/database/encryptionHelpers', () => ({
  ...jest.requireActual('@/database/encryptionHelpers'),
  decryptNumber: async (raw: string) => Number(raw),
  decryptOptionalString: async (raw?: string | null) => (raw ? raw : undefined),
}));

const NOW = new Date(2026, 11, 31, 12).getTime();
const STARTED = new Date(2026, 11, 30, 18).getTime();

async function addExercise(
  id: string,
  name: string,
  trackingType = 'weight_reps',
  equipmentType = 'barbell',
  muscleGroup = 'chest'
) {
  await database.write(async () => {
    await database.get<Exercise>('exercises').create((record) => {
      Object.assign(record._raw, {
        id,
        name,
        muscle_group: muscleGroup,
        equipment_type: equipmentType,
        tracking_type: trackingType,
        mechanic_type: 'compound',
        source: 'user',
        load_multiplier: 1,
        created_at: NOW,
        updated_at: NOW,
      });
    });
  });
}

async function addWeight(value: number) {
  await database.write(async () => {
    await database.get<UserMetric>('user_metrics').create((record) => {
      Object.assign(record._raw, {
        type: 'weight',
        value: String(value),
        unit: 'kg',
        date: NOW - 86_400_000,
        timezone: '+00:00',
        created_at: NOW,
        updated_at: NOW,
      });
    });
  });
}

async function addMuscleLink(
  exerciseId: string,
  name = 'pectoralis_major',
  role: 'primary' | 'secondary' = 'primary'
) {
  await database.write(async () => {
    const muscle = await database.get<Muscle>('muscles').create((record) => {
      Object.assign(record._raw, {
        name,
        muscle_group: 'chest',
        display_name: name,
        created_at: NOW,
        updated_at: NOW,
      });
    });
    await database.get<ExerciseMuscle>('exercise_muscles').create((record) => {
      Object.assign(record._raw, {
        exercise_id: exerciseId,
        muscle_id: muscle.id,
        role,
        created_at: NOW,
        updated_at: NOW,
      });
    });
  });
}

async function addWorkout({
  id,
  startedAt,
  totalVolume,
  exerciseId,
  sets,
  deleted = false,
}: {
  id: string;
  startedAt: number;
  totalVolume: number | null;
  exerciseId: string;
  sets: { weight: number; reps: number; setType?: string; status?: string }[];
  deleted?: boolean;
}) {
  await database.write(async () => {
    const log = await database.get<WorkoutLog>('workout_logs').create((record) => {
      Object.assign(record._raw, {
        id,
        workout_name: 'Push day',
        started_at: startedAt,
        completed_at: startedAt + 3_600_000,
        paused_ms: 0,
        timezone: '+00:00',
        total_volume: totalVolume,
        calories_burned: 0,
        exhaustion_level: 0,
        workout_score: 0,
        type: 'strength',
        deleted_at: deleted ? startedAt : null,
        created_at: startedAt,
        updated_at: startedAt,
      });
    });
    const logExercise = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .create((record) => {
        Object.assign(record._raw, {
          workout_log_id: log.id,
          exercise_id: exerciseId,
          exercise_order: 0,
          created_at: startedAt,
          updated_at: startedAt,
        });
      });

    for (const [order, set] of sets.entries()) {
      await database.get<WorkoutLogSet>('workout_log_sets').create((record) => {
        Object.assign(record._raw, {
          log_exercise_id: logExercise.id,
          weight: set.weight,
          reps: set.reps,
          reps_in_reserve: 0,
          rest_time_after: 60,
          completion_status: set.status ?? 'performed',
          set_type: set.setType ?? 'normal',
          set_order: order + 1,
          created_at: startedAt + order,
          updated_at: startedAt + order,
        });
      });
    }
  });
}

type MinimalLogSpec = {
  startedAt: number;
  timezone?: string;
  completedAt?: number | null;
  deleted?: boolean;
  type?: string;
  activity?: string | null;
};

async function addMinimalLogs(specs: readonly MinimalLogSpec[]) {
  await database.write(async () => {
    const collection = database.get<WorkoutLog>('workout_logs');
    for (let offset = 0; offset < specs.length; offset += 500) {
      const records = specs.slice(offset, offset + 500).map((spec, index) =>
        collection.prepareCreate((record) => {
          const completedAt =
            spec.completedAt === undefined ? spec.startedAt + 3_600_000 : spec.completedAt;
          Object.assign(record._raw, {
            workout_name: `Workout ${offset + index}`,
            started_at: spec.startedAt,
            completed_at: completedAt,
            paused_ms: 0,
            timezone: spec.timezone ?? null,
            total_volume: 0,
            calories_burned: 0,
            exhaustion_level: 0,
            workout_score: 0,
            type: spec.type ?? 'strength',
            activity: spec.activity ?? null,
            deleted_at: spec.deleted ? spec.startedAt : null,
            created_at: spec.startedAt,
            updated_at: spec.startedAt,
          });
        })
      );
      await database.batch(...records);
    }
  });
}

beforeEach(async () => {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
});

describe('shown volume agreement', () => {
  it('shows the same workout volume in the session, the summary, the profile and the history', async () => {
    await addExercise('ex-bench', 'Bench Press');
    await addMuscleLink('ex-bench');
    await addWorkout({
      id: 'log-1',
      startedAt: STARTED,
      totalVolume: 211.8,
      exerciseId: 'ex-bench',
      sets: [
        { weight: 40, reps: 10, setType: 'warmup' },
        { weight: 90, reps: 10 },
        { weight: 82.5, reps: 6 },
      ],
    });

    const { sets } = await WorkoutService.getWorkoutWithDetails('log-1');
    const bodyWeightKg = 0;
    expect(sessionTotals(sets, { bodyWeightKg })).toEqual({
      workingSets: 2,
      volumeKg: 1395,
    });
    expect(shownVolumeKg(sets, { bodyWeightKg })).toBe(1395);

    const workouts = await TrainingProfileRepository.fetchWorkouts();
    expect(workouts).toEqual([expect.objectContaining({ id: 'log-1', volumeKg: 1395 })]);
    const feed = await TrainingProfileRepository.fetchFeed(5);
    expect(feed.items[0]).toMatchObject({ volumeKg: 1395 });

    const volumes = await TrainingStatsRepository.fetchShownVolumesForLogs(
      [{ id: 'log-1' }],
      bodyWeightKg
    );
    expect(volumes.get('log-1')).toBe(1395);
    expect(await TrainingStatsRepository.fetchShownVolumeForLog('log-1', bodyWeightKg)).toBe(1395);

    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.workouts).toHaveLength(1);
    expect(shownWorkoutVolumeKg(loaded.workouts[0], { bodyWeightKg })).toBe(1395);
  });

  it('uses the account body weight for bodyweight exercises in session and profile', async () => {
    await addWeight(80);
    await addExercise('ex-pullup', 'Pull-up', 'bodyweight_weighted');
    await addWorkout({
      id: 'log-bw',
      startedAt: STARTED,
      totalVolume: 0,
      exerciseId: 'ex-pullup',
      sets: [{ weight: 10, reps: 8 }],
    });

    const { sets } = await WorkoutService.getWorkoutWithDetails('log-bw');
    expect(sessionTotals(sets, { bodyWeightKg: 80 }).volumeKg).toBe(90 * 8);
    expect(shownVolumeKg(sets, { bodyWeightKg: 80 })).toBe(90 * 8);
    const workouts = await TrainingProfileRepository.fetchWorkouts();
    expect(workouts[0].volumeKg).toBe(90 * 8);
    const feed = await TrainingProfileRepository.fetchFeed(5);
    expect(feed.items[0].volumeKg).toBe(90 * 8);
  });

  it('doubles only shown volume for a dumbbell exercise marked count both, in history and stats', async () => {
    await addExercise('ex-db', 'Dumbbell Press', 'weight_reps', 'dumbbell');
    await addMuscleLink('ex-db');
    await addWorkout({
      id: 'log-db',
      startedAt: STARTED,
      totalVolume: 211.8,
      exerciseId: 'ex-db',
      sets: [{ weight: 20, reps: 10 }],
    });
    await ExerciseUserSettingsService.setCountBoth('ex-db', true);
    const countBothExerciseIds = await ExerciseUserSettingsService.getCountBothExerciseIds();

    expect([...countBothExerciseIds]).toEqual(['ex-db']);
    expect(shownVolumeKg([], { countBothExerciseIds })).toBe(0);

    const { sets } = await WorkoutService.getWorkoutWithDetails('log-db');
    expect(sessionTotals(sets, { bodyWeightKg: 0 }).volumeKg).toBe(20 * 10);
    expect(sessionTotals(sets, { bodyWeightKg: 0, countBothExerciseIds }).volumeKg).toBe(
      20 * 10 * 2
    );
    expect(shownVolumeKg(sets, { bodyWeightKg: 0, countBothExerciseIds })).toBe(20 * 10 * 2);

    const workouts = await TrainingProfileRepository.fetchWorkouts();
    expect(workouts[0]?.volumeKg).toBe(20 * 10 * 2);
    const feed = await TrainingProfileRepository.fetchFeed(5);
    expect(feed.items[0]?.volumeKg).toBe(20 * 10 * 2);

    const volumes = await TrainingStatsRepository.fetchShownVolumesForLogs([{ id: 'log-db' }], 0);
    expect(volumes.get('log-db')).toBe(20 * 10 * 2);
    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.countBothExerciseIds?.has('ex-db')).toBe(true);
    expect(
      shownWorkoutVolumeKg(loaded.workouts[0], {
        bodyWeightKg: 0,
        countBothExerciseIds: loaded.countBothExerciseIds,
      })
    ).toBe(20 * 10 * 2);
  });

  it('loads muscle links and one exercise history from the database', async () => {
    await addExercise('ex-bench', 'Bench Press');
    await addMuscleLink('ex-bench');
    await addWorkout({
      id: 'log-1',
      startedAt: STARTED,
      totalVolume: 211.8,
      exerciseId: 'ex-bench',
      sets: [{ weight: 90, reps: 10 }],
    });
    await addWorkout({
      id: 'log-deleted',
      startedAt: STARTED + 86_400_000,
      totalVolume: 999,
      exerciseId: 'ex-bench',
      sets: [{ weight: 200, reps: 1 }],
      deleted: true,
    });

    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.workouts).toHaveLength(1);
    expect(loaded.workouts[0].exercises[0].exercise.muscles).toEqual([
      { name: 'pectoralis_major', role: 'primary' },
    ]);

    const forExercise = await TrainingStatsRepository.loadForExercise('ex-bench');
    expect(forExercise.exercise?.name).toBe('Bench Press');
    expect(forExercise.workouts).toHaveLength(1);
    const stats = exerciseStats({
      exercise: forExercise.exercise!,
      workouts: forExercise.workouts,
      context: { bodyWeightKg: forExercise.bodyWeightKg },
    });
    expect(stats.series.volume).toEqual([
      expect.objectContaining({ workoutId: 'log-1', value: 900 }),
    ]);
  });
});

describe('soft-deleted exercise history', () => {
  async function addDeletedExerciseHistory() {
    await addWeight(80);
    await addExercise('ex-deleted-bw', 'Deleted Pull-up', 'bodyweight_weighted', 'bodyweight');
    await addMuscleLink('ex-deleted-bw', 'latissimus_dorsi');
    await addWorkout({
      id: 'log-deleted-ex',
      startedAt: STARTED,
      totalVolume: 0,
      exerciseId: 'ex-deleted-bw',
      sets: [{ weight: 10, reps: 8 }],
    });
    await database.write(async () => {
      const exercise = await database.get<Exercise>('exercises').find('ex-deleted-bw');
      await exercise.update((record) => {
        record.deletedAt = NOW;
        record.updatedAt = NOW;
      });
    });
  }

  it('keeps the name, tracking type, equipment and muscles of a soft-deleted exercise in statistics and history', async () => {
    await addDeletedExerciseHistory();

    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.workouts).toHaveLength(1);
    expect(loaded.workouts[0].exercises[0].exercise).toEqual({
      id: 'ex-deleted-bw',
      name: 'Deleted Pull-up',
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
      muscles: [{ name: 'latissimus_dorsi', role: 'primary' }],
    });

    const forExercise = await TrainingStatsRepository.loadForExercise('ex-deleted-bw');
    expect(forExercise.exercise).toEqual({
      id: 'ex-deleted-bw',
      name: 'Deleted Pull-up',
      trackingType: 'bodyweight_weighted',
      equipmentType: 'bodyweight',
      muscles: [{ name: 'latissimus_dorsi', role: 'primary' }],
    });
    expect(forExercise.workouts).toHaveLength(1);
  });

  it('computes shown profile and history volume with the soft-deleted exercise context', async () => {
    await addDeletedExerciseHistory();
    const expectedVolume = (80 + 10) * 8;

    const workouts = await TrainingProfileRepository.fetchWorkouts();
    expect(workouts).toEqual([
      expect.objectContaining({ id: 'log-deleted-ex', volumeKg: expectedVolume }),
    ]);
    const feed = await TrainingProfileRepository.fetchFeed(5);
    expect(feed.items[0]).toMatchObject({ volumeKg: expectedVolume });

    const volumes = await TrainingStatsRepository.fetchShownVolumesForLogs(
      [{ id: 'log-deleted-ex' }],
      80
    );
    expect(volumes.get('log-deleted-ex')).toBe(expectedVolume);
    expect(await TrainingStatsRepository.fetchShownVolumeForLog('log-deleted-ex', 80)).toBe(
      expectedVolume
    );

    const forExercise = await TrainingStatsRepository.loadForExercise('ex-deleted-bw');
    const stats = exerciseStats({
      exercise: forExercise.exercise!,
      workouts: forExercise.workouts,
      context: { bodyWeightKg: 80 },
    });
    expect(stats.exerciseName).toBe('Deleted Pull-up');
    expect(stats.series.volume).toEqual([
      expect.objectContaining({ workoutId: 'log-deleted-ex', value: expectedVolume }),
    ]);
  });

  it('keeps muscle links in place when the delete path soft-deletes an exercise', async () => {
    await addExercise('ex-no-history', 'No History');
    await addMuscleLink('ex-no-history', 'pectoralis_major');

    await ExerciseService.deleteExercise('ex-no-history');

    const exercise = await database.get<Exercise>('exercises').find('ex-no-history');
    expect(exercise.deletedAt).toEqual(expect.any(Number));
    const links = await database
      .get<ExerciseMuscle>('exercise_muscles')
      .query(Q.where('exercise_id', 'ex-no-history'), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    expect(links).toHaveLength(1);
  });
});

describe('exercises without muscle links', () => {
  it('takes muscles, radar, sets and breakdown from muscleGroup without writing links', async () => {
    await addExercise('ex-own', 'Own Press', 'weight_reps', 'barbell', 'chest');
    await addWorkout({
      id: 'log-own',
      startedAt: STARTED,
      totalVolume: 0,
      exerciseId: 'ex-own',
      sets: [
        { weight: 50, reps: 8 },
        { weight: 50, reps: 8 },
      ],
    });

    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.workouts[0].exercises[0].exercise.muscles).toEqual([
      { name: 'chest', role: 'primary' },
    ]);

    const today = new Date(2026, 11, 31, 12).getTime();
    const groupStats = muscleGroupStats({ workouts: loaded.workouts, period: '30d', today });
    expect(groupStats.totalSets).toBe(2);
    expect(groupStats.sets.chest).toBe(2);
    expect(groupStats.sets.back).toBe(0);

    const slugStats = muscleSlugStats({ workouts: loaded.workouts, period: '30d', today });
    expect(slugStats.sets.chest).toBe(2);

    const breakdown = muscleExerciseBreakdown({ workouts: loaded.workouts, period: '30d', today });
    expect(breakdown.groups.chest).toEqual([
      { exerciseId: 'ex-own', exerciseName: 'Own Press', sets: 2 },
    ]);
    expect(breakdown.slugs.chest).toEqual([
      { exerciseId: 'ex-own', exerciseName: 'Own Press', sets: 2 },
    ]);

    const links = await database
      .get<ExerciseMuscle>('exercise_muscles')
      .query(Q.where('exercise_id', 'ex-own'))
      .fetch();
    expect(links).toHaveLength(0);

    const forExercise = await TrainingStatsRepository.loadForExercise('ex-own');
    expect(forExercise.exercise?.muscles).toEqual([{ name: 'chest', role: 'primary' }]);
  });

  it('keeps the linked muscles when an exercise has links', async () => {
    await addExercise('ex-link', 'Linked Press', 'weight_reps', 'barbell', 'legs');
    await addMuscleLink('ex-link', 'pectoralis_major');
    await addWorkout({
      id: 'log-link',
      startedAt: STARTED,
      totalVolume: 0,
      exerciseId: 'ex-link',
      sets: [{ weight: 50, reps: 8 }],
    });

    const loaded = await TrainingStatsRepository.loadAll();
    expect(loaded.workouts[0].exercises[0].exercise.muscles).toEqual([
      { name: 'pectoralis_major', role: 'primary' },
    ]);
  });
});

describe('month report date question', () => {
  const december = {
    start: new Date(2025, 11, 1).getTime(),
    endExclusive: new Date(2026, 0, 1).getTime(),
  };
  const january = {
    start: new Date(2026, 0, 1).getTime(),
    endExclusive: new Date(2026, 1, 1).getTime(),
  };

  it('uses stored-offset days and excludes deleted or unfinished workouts', async () => {
    await addMinimalLogs([
      { startedAt: new Date(2025, 11, 10, 12).getTime(), deleted: true },
      { startedAt: new Date(2025, 11, 11, 12).getTime(), completedAt: null },
    ]);
    expect(await TrainingProfileRepository.hasFinishedWorkoutInWindow(december)).toBe(false);

    const lateInstant = Date.UTC(2025, 11, 31, 23, 30);
    await addMinimalLogs([
      { startedAt: lateInstant, timezone: '+02:00', completedAt: lateInstant + 1_800_000 },
    ]);
    expect(await TrainingProfileRepository.hasFinishedWorkoutInWindow(december)).toBe(false);
    expect(await TrainingProfileRepository.hasFinishedWorkoutInWindow(january)).toBe(true);

    await addMinimalLogs([
      { startedAt: lateInstant, timezone: '-05:00', completedAt: lateInstant + 1_800_000 },
    ]);
    expect(await TrainingProfileRepository.hasFinishedWorkoutInWindow(december)).toBe(true);
    expect(
      await TrainingProfileRepository.hasFinishedWorkoutInWindow({
        start: new Date(2025, 10, 1).getTime(),
        endExclusive: december.start,
      })
    ).toBe(false);
  });

  it('does not count a cardio log as a finished strength workout', async () => {
    await addMinimalLogs([
      {
        startedAt: new Date(2025, 11, 15, 12).getTime(),
        completedAt: new Date(2025, 11, 15, 12, 30).getTime(),
        type: 'cardio',
        activity: 'walk',
      },
    ]);

    expect(await TrainingProfileRepository.hasFinishedWorkoutInWindow(december)).toBe(false);
  });

  it('answers the month question for 1,000 workouts reading only workout logs', async () => {
    const base = new Date(2024, 0, 1, 12).getTime();
    const specs: MinimalLogSpec[] = Array.from({ length: 999 }, (_, index) => ({
      startedAt: base + index * 3_600_000,
      timezone: '+00:00',
    }));
    const lateInstant = Date.UTC(2025, 11, 31, 23, 30);
    specs.push({
      startedAt: lateInstant,
      timezone: '-05:00',
      completedAt: lateInstant + 1_800_000,
    });
    await addMinimalLogs(specs);

    const getSpy = jest.spyOn(database, 'get');
    getSpy.mockClear();
    try {
      await expect(TrainingProfileRepository.hasFinishedWorkoutInWindow(december)).resolves.toBe(
        true
      );
      expect(getSpy.mock.calls.map(([table]) => table)).toEqual(['workout_logs']);
    } finally {
      getSpy.mockRestore();
    }
  });
});
