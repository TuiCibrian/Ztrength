import { fetchByIds } from '@/database/queryByIds';
import { ProgressService } from '@/database/services/ProgressService';
import { UserMetricService } from '@/database/services/UserMetricService';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((col, cond) => ({ col, cond })),
    eq: jest.fn((val) => ({ eq: val })),
    gte: jest.fn(),
    lt: jest.fn(),
    lte: jest.fn(),
    between: jest.fn(),
    and: jest.fn(),
    or: jest.fn(),
    oneOf: jest.fn(),
    notEq: jest.fn(),
    sortBy: jest.fn(),
    desc: 'desc',
    asc: 'asc',
  },
}));
jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/database/services/NutritionService', () => ({ NutritionService: {} }));
jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: { cycles: jest.fn(), periods: jest.fn() },
  readPeriods: jest.fn(),
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getUseBfForCalculations: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getMetricsHistory: jest.fn(),
    getUserBodyWeightKgForVolume: jest.fn(),
  },
}));
jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {
    getCountBothExerciseIds: jest.fn(async () => new Set<string>()),
  },
}));

const svc = ProgressService as unknown as {
  calculateMacroMuscleHistory: (
    nutritionDaily: unknown[],
    workoutLogs: unknown[],
    startDate: number,
    endDate: number,
    aggregation: 'daily' | 'weekly' | 'monthly'
  ) => Promise<{ date: number; muscleGroupVolume: Record<string, number> }[]>;
  calculateWorkoutVolumeHistory: (
    workoutLogs: unknown[]
  ) => Promise<{ date: number; volume: number }[]>;
  calculateRecoveryTrainingHistory: (
    workoutLogs: { id: string; startedAt: number; timezone: string; totalVolume?: number }[],
    aggregation: 'daily' | 'weekly' | 'monthly',
    volumeByLog?: ReadonlyMap<string, number>
  ) => { date: number; volume: number }[];
};

const logs = [{ id: 'log-0', startedAt: Date.UTC(2026, 0, 2, 12), timezone: '+00:00' }];
const nutrition = [
  {
    date: Date.UTC(2026, 0, 2),
    calories: 2000,
    protein: 150,
    carbs: 200,
    fat: 60,
    fiber: 25,
  },
];
const macros = (muscleGroup = 'Chest') =>
  svc
    .calculateMacroMuscleHistory(
      nutrition,
      logs,
      Date.UTC(2026, 0, 1),
      Date.UTC(2026, 0, 3),
      'daily'
    )
    .then((points) => points[0].muscleGroupVolume[muscleGroup] ?? 0);

function mockHistory(
  exercise: Record<string, unknown>,
  sets: Record<string, unknown>[],
  muscleGroup = 'Chest'
) {
  jest.mocked(fetchByIds).mockImplementation(async (table: string) => {
    if (table === 'workout_log_exercises') {
      return [{ id: 'le-1', workoutLogId: 'log-0', exerciseId: 'ex-1' }] as never;
    }

    if (table === 'exercises') {
      return [{ id: 'ex-1', muscleGroup, ...exercise }] as never;
    }

    if (table === 'workout_log_sets') {
      return sets.map((set, index) => ({
        id: `set-${index}`,
        logExerciseId: 'le-1',
        repsInReserve: 0,
        setType: 'normal',
        completionStatus: 'performed',
        ...set,
      })) as never;
    }

    return [] as never;
  });
}

describe('ProgressService muscle volume uses the tracking model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(UserMetricService.getUserBodyWeightKgForVolume).mockResolvedValue(80);
  });

  it('uses shown weight times reps for a null-typed exercise', async () => {
    mockHistory({ equipmentType: 'barbell', trackingType: null }, [{ weight: 100, reps: 5 }]);

    const volume = await macros();
    expect(volume).toBe(100 * 5);
  });

  it('uses the effective load for bodyweight-assisted and time/distance types', async () => {
    mockHistory({ equipmentType: 'bodyweight', trackingType: 'bodyweight_assisted' }, [
      { weight: 25, reps: 5 },
    ]);
    const assisted = await macros();
    expect(assisted).toBe((80 - 25) * 5);
    expect(assisted).not.toBe(25 * 5);

    mockHistory({ equipmentType: 'bodyweight', trackingType: 'duration' }, [
      { weight: 40, reps: 10, durationS: 60 },
    ]);
    expect(await macros('Chest')).toBe(0);

    mockHistory({ equipmentType: 'cardio', trackingType: 'distance_duration' }, [
      { weight: 40, reps: 10, durationS: 60, distanceM: 1200 },
    ]);
    expect(await macros('Chest')).toBe(0);
  });

  it('shows 1395 kg for 90x10 and 82.5x6 in muscle history instead of stored estimated volume', async () => {
    mockHistory({ equipmentType: 'barbell', trackingType: 'weight_reps' }, [
      { weight: 90, reps: 10 },
      { weight: 82.5, reps: 6 },
      { weight: 40, reps: 10, setType: 'warmup' },
    ]);

    expect(await macros()).toBe(90 * 10 + 82.5 * 6);
  });

  it('shows shown workout volume in the progress volume history instead of stored totalVolume', async () => {
    mockHistory({ equipmentType: 'barbell', trackingType: 'weight_reps' }, [
      { weight: 90, reps: 10 },
      { weight: 82.5, reps: 6 },
    ]);
    const log = {
      id: 'log-0',
      startedAt: Date.UTC(2026, 0, 2, 12),
      timezone: '+00:00',
      totalVolume: 211.8,
    };

    const history = await svc.calculateWorkoutVolumeHistory([log]);

    expect(history[0].volume).toBe(90 * 10 + 82.5 * 6);
  });

  it('aggregates recovery training volume from shown volume, not stored totalVolume', () => {
    const log = {
      id: 'log-0',
      startedAt: Date.UTC(2026, 0, 2, 12),
      timezone: '+00:00',
      totalVolume: 211.8,
    };

    const history = svc.calculateRecoveryTrainingHistory(
      [log],
      'daily',
      new Map([['log-0', 1395]])
    );

    expect(history[0].volume).toBe(1395);
  });
});
