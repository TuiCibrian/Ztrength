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
jest.mock('@/services/healthConnectWorkout', () => ({
  writeWorkoutToHealthConnect: jest.fn(async () => undefined),
}));
jest.mock('@/services/notificationReplan', () => ({
  replanTrainingNotifications: jest.fn(),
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

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutService } from '@/database/services/WorkoutService';
import { workoutDurationMs } from '@/utils/workoutDuration';

const NOW = 1_800_000_000_000;

async function resetDatabase() {
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });
}

async function createLog() {
  return database.write(async () =>
    database.get<WorkoutLog>('workout_logs').create((record) => {
      record.workoutName = 'Core Day';
      record.startedAt = NOW;
      record.createdAt = NOW;
      record.updatedAt = NOW;
    })
  );
}

beforeEach(resetDatabase);

describe('WorkoutService pause and resume', () => {
  it('pauses once, resumes adding the open pause, and ignores repeated calls', async () => {
    const log = await createLog();

    await WorkoutService.pauseWorkout(log.id, NOW + 60_000);
    await WorkoutService.pauseWorkout(log.id, NOW + 90_000);
    let stored = await database.get<WorkoutLog>('workout_logs').find(log.id);
    expect(stored.pausedAt).toBe(NOW + 60_000);
    expect(stored.pausedMs ?? null).toBeNull();

    await WorkoutService.resumeWorkout(log.id, NOW + 120_000);
    await WorkoutService.resumeWorkout(log.id, NOW + 180_000);
    stored = await database.get<WorkoutLog>('workout_logs').find(log.id);
    expect(stored.pausedAt ?? null).toBeNull();
    expect(stored.pausedMs).toBe(60_000);
  });

  it('adds the open pause when finishing and records the real completion time', async () => {
    const log = await createLog();
    await WorkoutService.pauseWorkout(log.id, NOW + 30_000);

    await WorkoutService.completeWorkout(log.id, NOW + 300_000);
    const stored = await database.get<WorkoutLog>('workout_logs').find(log.id);

    expect(stored.completedAt).toBe(NOW + 300_000);
    expect(stored.pausedAt ?? null).toBeNull();
    expect(stored.pausedMs).toBe(270_000);
    expect(workoutDurationMs(stored)).toBe(30_000);
  });

  it('keeps the finished pause and the open pause together', async () => {
    const log = await createLog();
    await WorkoutService.pauseWorkout(log.id, NOW + 30_000);
    await WorkoutService.resumeWorkout(log.id, NOW + 50_000);
    await WorkoutService.pauseWorkout(log.id, NOW + 100_000);

    await WorkoutService.completeWorkout(log.id, NOW + 200_000);
    const stored = await database.get<WorkoutLog>('workout_logs').find(log.id);

    expect(stored.pausedMs).toBe(120_000);
    expect(workoutDurationMs(stored)).toBe(80_000);
  });
});
