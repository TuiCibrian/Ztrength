import { ExerciseService } from '@/database/services/ExerciseService';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: (field: string, condition: unknown) => ({ field, condition }),
    eq: (value: unknown) => value,
    oneOf: (values: unknown[]) => ({ values }),
    sortBy: (field: string) => ({ kind: 'sortBy', field }),
    take: (count: number) => ({ kind: 'take', count }),
    asc: 'asc',
    desc: 'desc',
  },
}));

jest.mock('@/database/models/Exercise', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/ExerciseAlias', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/exerciseCatalogueSyncState', () => ({
  forgetExerciseCatalogueSync: jest.fn(async () => undefined),
}));
jest.mock('@/database/exerciseSearchCondition', () => ({
  exerciseSearchCondition: jest.fn(() => null),
}));
jest.mock('@/data/exerciseCatalogue', () => ({
  getAllLocaleExerciseNamesBySlug: () => new Map(),
}));
jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: () => Promise<unknown>) => callback()),
  },
}));

const { database } = jest.requireMock('@/database/database-instance') as {
  database: { get: jest.Mock; write: jest.Mock };
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ExerciseService tracking type', () => {
  it('stores an explicit type when creating and leaves omitted types null', async () => {
    const explicit: any = { id: 'user-plank' };
    database.get.mockReturnValue({
      create: jest.fn(async (build: (record: any) => void) => {
        build(explicit);
        return explicit;
      }),
    });
    await ExerciseService.createExercise(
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
    expect(explicit.trackingType).toBe('duration');

    const legacy: any = { id: 'user-squat' };
    database.get.mockReturnValue({
      create: jest.fn(async (build: (record: any) => void) => {
        build(legacy);
        return legacy;
      }),
    });
    await ExerciseService.createExercise('Squat', '', 'legs', 'barbell', 'compound');
    expect(legacy.trackingType).toBeUndefined();
  });

  it('updates the type of an own exercise', async () => {
    const exercise: any = {
      id: 'ex-1',
      deletedAt: null,
      source: 'user',
      trackingType: null,
      update: jest.fn(async (updater: (record: any) => void) => updater(exercise)),
    };
    database.get.mockReturnValue({ find: jest.fn(async () => exercise) });

    await ExerciseService.updateExercise('ex-1', { trackingType: 'reps_only' });

    expect(exercise.trackingType).toBe('reps_only');
  });

  it('keeps the stored type when the update does not mention it', async () => {
    const legacy: any = {
      id: 'ex-1',
      deletedAt: null,
      source: 'user',
      trackingType: null,
      update: jest.fn(async (updater: (record: any) => void) => updater(legacy)),
    };
    database.get.mockReturnValue({ find: jest.fn(async () => legacy) });

    await ExerciseService.updateExercise('ex-1', { description: 'edited' });

    expect(legacy.trackingType).toBeNull();
  });

  it('never changes the type of a bundled exercise', async () => {
    const bundled: any = {
      id: 'fx-Plank',
      deletedAt: null,
      source: 'app',
      trackingType: 'duration',
      update: jest.fn(async (updater: (record: any) => void) => updater(bundled)),
    };
    database.get.mockReturnValue({ find: jest.fn(async () => bundled) });

    await ExerciseService.updateExercise('fx-Plank', {
      description: 'edited',
      trackingType: 'weight_reps',
    });

    expect(bundled.trackingType).toBe('duration');
    expect(bundled.description).toBe('edited');
  });

  it('copies the type when duplicating an exercise', async () => {
    const original = {
      name: 'Plank',
      description: '',
      muscleGroup: 'core',
      equipmentType: 'bodyweight',
      mechanicType: 'isolation',
      source: 'app',
      loadMultiplier: 0,
      trackingType: 'duration',
    };
    const created: any = { id: 'user-plank-copy' };
    database.get.mockReturnValue({
      find: jest.fn(async () => original),
      create: jest.fn(async (build: (record: any) => void) => {
        build(created);
        return created;
      }),
    });

    await ExerciseService.duplicateExercise('fx-Plank');

    expect(created.trackingType).toBe('duration');
  });
});

describe('ExerciseService.hasExerciseHistory', () => {
  it('is true when a live log exercise has live sets', async () => {
    const setsQuery = { fetch: jest.fn(async () => [{ id: 'set-1' }]) };
    database.get.mockImplementation((table: string) =>
      table === 'workout_log_exercises'
        ? { query: jest.fn(() => ({ fetch: jest.fn(async () => [{ id: 'le-1' }]) })) }
        : { query: jest.fn(() => setsQuery) }
    );

    expect(await ExerciseService.hasExerciseHistory('ex-1')).toBe(true);
  });

  it('is false when there are no log exercises or no live sets', async () => {
    const setsQuery = { fetch: jest.fn(async () => []) };
    database.get.mockImplementation((table: string) =>
      table === 'workout_log_exercises'
        ? { query: jest.fn(() => ({ fetch: jest.fn(async () => []) })) }
        : { query: jest.fn(() => setsQuery) }
    );
    expect(await ExerciseService.hasExerciseHistory('ex-1')).toBe(false);
    expect(setsQuery.fetch).not.toHaveBeenCalled();

    database.get.mockImplementation((table: string) =>
      table === 'workout_log_exercises'
        ? { query: jest.fn(() => ({ fetch: jest.fn(async () => [{ id: 'le-1' }]) })) }
        : { query: jest.fn(() => setsQuery) }
    );
    expect(await ExerciseService.hasExerciseHistory('ex-1')).toBe(false);
  });
});
