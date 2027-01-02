import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { localDayKeyPlusCalendarDays, localDayStartMs } from '@/utils/calendarDate';

import { settingsGetMock } from './settingsGetMock';

let mockWorkoutLogs: any[] = [];
let mockStepMetrics: { date: number; updatedAt: number; value: number }[] = [];
let mockWeightMetric: { getDecrypted: () => Promise<{ value: number; unit: string }> } | null = {
  getDecrypted: async () => ({ value: 70, unit: 'kg' }),
};

const mockDatabaseGet = jest.fn((table: string) => ({
  query: jest.fn(() => ({
    fetch: jest.fn(async () => {
      if (table === 'workout_logs') {
        return mockWorkoutLogs;
      }

      return [];
    }),
    extend: jest.fn().mockReturnThis(),
  })),
}));

jest.mock('@/database/database-instance', () => ({
  database: { get: (table: string) => mockDatabaseGet(table) },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), getDisableMinimumCalories: jest.fn() },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: {
    getCurrentUser: jest.fn(async () => ({ gender: 'male', activityLevel: 2 })),
  },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    getMetricsHistory: jest.fn(async () =>
      mockStepMetrics.map((metric) => ({
        date: metric.date,
        updatedAt: metric.updatedAt,
        getDecrypted: async () => ({ value: metric.value }),
      }))
    ),
    getLatestOnOrBefore: jest.fn(async () => mockWeightMetric),
  },
}));
jest.mock('@/utils/dynamicNutritionTarget', () => ({ resolveDailyMacros: jest.fn() }));

const goal = {
  id: 'g1',
  targetMode: 'manual',
  totalCalories: 2400,
  protein: 165,
  carbs: 266,
  fats: 75,
  fiber: 30,
} as never;

const DAY = new Date(2026, 11, 10, 12, 0, 0);

function configure({
  activityTarget = true,
  activityTargetSteps = true,
  intuitiveEatingMode = false,
  disableMinimumCalories = false,
  trainingCarbDays = [],
}: {
  activityTarget?: boolean;
  activityTargetSteps?: boolean;
  intuitiveEatingMode?: boolean;
  disableMinimumCalories?: boolean;
  trainingCarbDays?: number[];
} = {}) {
  jest.mocked(SettingsService.get).mockImplementation(
    settingsGetMock({
      trainingCarbDays,
      activityTarget,
      activityTargetSteps,
      intuitiveEatingMode,
      disableMinimumCalories,
    })
  );
  jest.mocked(SettingsService.getDisableMinimumCalories).mockResolvedValue(disableMinimumCalories);
}

function stepMetric(dayMs: number, value: number, updatedAt = 1) {
  return { date: dayMs, updatedAt, value };
}

function historySteps(averageStepsPerDay: number, days = 28) {
  const dayStart = localDayStartMs(DAY);
  return Array.from({ length: days }, (_, index) =>
    stepMetric(localDayKeyPlusCalendarDays(dayStart, -(index + 1)), averageStepsPerDay)
  );
}

function completedWorkout(overrides: Record<string, unknown> = {}) {
  const startedAt = new Date(2026, 11, 10, 10, 0, 0).getTime();
  return {
    id: 'w1',
    workoutName: 'Push A',
    startedAt,
    completedAt: startedAt + 60 * 60 * 1000,
    pausedMs: undefined,
    activity: undefined,
    effort: undefined,
    caloriesBurned: 310,
    distanceM: undefined,
    workoutType: undefined,
    ...overrides,
  };
}

describe('NutritionTargetService.resolveForDay with activity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWorkoutLogs = [];
    mockStepMetrics = [];
    mockWeightMetric = { getDecrypted: async () => ({ value: 70, unit: 'kg' }) };
    configure();
  });

  it('matches the sketch example with 28 days of history, a workout and steps', async () => {
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(DAY), 4750)];
    mockWorkoutLogs = [completedWorkout()];

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved).toMatchObject({
      totalCalories: 2640,
      protein: 165,
      carbs: 326,
      fats: 75,
      fiber: 30,
    });
    expect(resolved.dayKind).toBeUndefined();
    expect(resolved.activity).toMatchObject({
      idleCalories: 2140,
      averageActivity: 260,
      averageActivityEstimated: false,
      recordedDays: 28,
      todayActivity: 500,
      deltaFromIdleCalories: 500,
      deltaFromIdleCarbs: 125,
      deltaCarbs: 60,
    });
    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2140 },
      { kind: 'workout', id: 'w1', name: 'Push A', minutes: 60, calories: 310 },
      { kind: 'steps', steps: 4750, calories: 190 },
    ]);
  });

  it('replaces fixed training-day carbs while activity adjustment is on', async () => {
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(DAY), 4750)];
    mockWorkoutLogs = [completedWorkout()];
    configure({ trainingCarbDays: [3] });

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.totalCalories).toBe(2640);
    expect(resolved.carbs).toBe(326);
    expect(resolved.dayKind).toBeUndefined();
  });

  it('leaves the base resolve unchanged', async () => {
    configure();
    const base = await NutritionTargetService.resolve(goal, DAY);
    expect(base).toMatchObject({ totalCalories: 2400, carbs: 266 });
    expect(base.activity).toBeUndefined();
  });

  it('stays off by default and calls no activity data', async () => {
    configure({ activityTarget: false });
    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);
    expect(resolved).toMatchObject({ totalCalories: 2400, carbs: 266 });
    expect(resolved.activity).toBeUndefined();
    expect(UserMetricService.getMetricsHistory).not.toHaveBeenCalled();
  });

  it('is unavailable with intuitive eating', async () => {
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(DAY), 4750)];
    mockWorkoutLogs = [completedWorkout()];
    configure({ intuitiveEatingMode: true });

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved).toMatchObject({ totalCalories: 2400, carbs: 266 });
    expect(resolved.activity).toBeUndefined();
    expect(UserMetricService.getMetricsHistory).not.toHaveBeenCalled();
  });

  it('estimates the average from the profile with under 14 recorded days', async () => {
    const dayStart = localDayStartMs(DAY);
    mockStepMetrics = Array.from({ length: 13 }, (_, index) =>
      stepMetric(localDayKeyPlusCalendarDays(dayStart, -(index + 1)), 10000)
    );

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity).toMatchObject({
      averageActivity: 300,
      averageActivityEstimated: true,
      recordedDays: 13,
      totalCalories: 2100,
    });
  });

  it('uses the profile estimate with no history at all', async () => {
    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity).toMatchObject({
      averageActivity: 300,
      averageActivityEstimated: true,
      recordedDays: 0,
      idleCalories: 2100,
      todayActivity: 0,
      totalCalories: 2100,
      carbs: 191,
    });
  });

  it('matches the sketch rest day: 2140 with only steps adds 100 and keeps 2240 with 226 g carbs', async () => {
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(DAY), 2500)];

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved).toMatchObject({
      totalCalories: 2240,
      carbs: 226,
      protein: 165,
      fats: 75,
      fiber: 30,
    });
    expect(resolved.activity).toMatchObject({
      idleCalories: 2140,
      todayActivity: 100,
      deltaFromIdleCalories: 100,
      deltaFromIdleCarbs: 25,
      hasStepsActivity: true,
      hasWorkoutOrSportActivity: false,
    });
    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2140 },
      { kind: 'steps', steps: 2500, calories: 100 },
    ]);
  });

  it('leaves steps out of today and the history when counting steps is off', async () => {
    mockStepMetrics = [...historySteps(10000), stepMetric(localDayStartMs(DAY), 8000)];
    mockWorkoutLogs = [completedWorkout()];
    configure({ activityTargetSteps: false });

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity).toMatchObject({
      averageActivity: 300,
      averageActivityEstimated: true,
      recordedDays: 0,
      todayActivity: 310,
      idleCalories: 2100,
      totalCalories: 2410,
      carbs: 268.5,
    });
    expect(resolved.activity?.steps).toMatchObject({ rawSteps: 8000, countedSteps: 0 });
    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2100 },
      { kind: 'workout', id: 'w1', name: 'Push A', minutes: 60, calories: 310 },
    ]);
  });

  it('nests a sport with steps and nets a cardio log without touching stored rows', async () => {
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(DAY), 10000)];
    const startedAt = new Date(2026, 11, 10, 8, 0, 0).getTime();
    mockWorkoutLogs = [
      completedWorkout({
        id: 'run1',
        workoutName: 'Run',
        activity: 'run',
        distanceM: 5000,
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
        startedAt,
        completedAt: startedAt + 30 * 60 * 1000,
      }),
      completedWorkout({
        id: 'padel1',
        workoutName: 'Padel',
        activity: 'padel',
        effort: 'normal',
        caloriesBurned: 450,
        startedAt: startedAt + 2 * 60 * 60 * 1000,
        completedAt: startedAt + 2 * 60 * 60 * 1000 + 90 * 60 * 1000,
      }),
    ];
    mockWeightMetric = { getDecrypted: async () => ({ value: 70, unit: 'kg' }) };

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity?.todayActivity).toBe(350 + 450);
    expect(resolved.activity?.steps).toMatchObject({
      rawSteps: 10000,
      estimatedDuringActivities: 4500 + 9000,
      countedSteps: 0,
    });
  });

  it('keeps an app-estimated run net after a same-day weight change uses the saved estimate facts', async () => {
    const startedAt = new Date(2026, 11, 10, 8, 0, 0).getTime();
    mockWorkoutLogs = [
      completedWorkout({
        id: 'run1',
        workoutName: 'Run',
        activity: 'run',
        distanceM: 5000,
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
        startedAt,
        completedAt: startedAt + 30 * 60 * 1000,
      }),
    ];
    mockWeightMetric = { getDecrypted: async () => ({ value: 80, unit: 'kg' }) };

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2100 },
      { kind: 'sport', id: 'run1', name: 'Run', minutes: 30, calories: 350 },
    ]);
  });

  it('keeps an app-estimated past-day run net using its saved weight instead of the looked-up weight', async () => {
    const startedAt = new Date(2026, 11, 10, 8, 0, 0).getTime();
    mockWorkoutLogs = [
      completedWorkout({
        id: 'run1',
        workoutName: 'Run',
        activity: 'run',
        distanceM: 5000,
        caloriesBurned: 443,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
        startedAt,
        completedAt: startedAt + 30 * 60 * 1000,
      }),
    ];
    mockWeightMetric = { getDecrypted: async () => ({ value: 70, unit: 'kg' }) };

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity?.todayActivity).toBe(400);
    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2100 },
      { kind: 'sport', id: 'run1', name: 'Run', minutes: 30, calories: 400 },
    ]);
  });

  it('keeps manual, watch and legacy cardio calories as supplied even when equal to the estimate', async () => {
    const startedAt = new Date(2026, 11, 10, 8, 0, 0).getTime();
    mockWorkoutLogs = [
      completedWorkout({
        id: 'manual',
        workoutName: 'Run',
        activity: 'run',
        distanceM: 5000,
        caloriesBurned: 387,
        caloriesSource: 'override',
        startedAt,
        completedAt: startedAt + 30 * 60 * 1000,
      }),
      completedWorkout({
        id: 'legacy',
        workoutName: 'Run',
        activity: 'run',
        distanceM: 5000,
        caloriesBurned: 387,
        startedAt: startedAt + 60 * 60 * 1000,
        completedAt: startedAt + 90 * 60 * 1000,
      }),
    ];

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity?.todayActivity).toBe(387 + 387);
  });

  it('uses the generic sport MET model for a run or walk with effort and no stored calories', async () => {
    const startedAt = new Date(2026, 11, 10, 8, 0, 0).getTime();
    mockWorkoutLogs = [
      completedWorkout({
        id: 'walk-effort',
        workoutName: 'Walk with effort',
        activity: 'walk',
        effort: 'normal',
        distanceM: 5000,
        caloriesBurned: undefined,
        startedAt,
        completedAt: startedAt + 30 * 60 * 1000,
      }),
    ];
    mockWeightMetric = { getDecrypted: async () => ({ value: 70, unit: 'kg' }) };

    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);

    expect(resolved.activity?.todayActivity).toBe(92);
    expect(resolved.activity?.rows).toEqual([
      { kind: 'idle', calories: 2100 },
      { kind: 'sport', id: 'walk-effort', name: 'Walk with effort', minutes: 30, calories: 92 },
    ]);
  });

  it('keeps the calorie minimum unless the person turned it off', async () => {
    mockStepMetrics = [...historySteps(25000)];
    const resolved = await NutritionTargetService.resolveForDay(goal, DAY);
    expect(resolved.activity).toMatchObject({
      averageActivity: 1000,
      totalCalories: 1500,
      limit: 'minimumCalories',
      carbs: 41,
    });

    configure({ disableMinimumCalories: true });
    const disabled = await NutritionTargetService.resolveForDay(goal, DAY);
    expect(disabled.activity).toMatchObject({
      totalCalories: 1400,
      limit: null,
    });
  });

  it('counts 28 local calendar days across a daylight saving change', async () => {
    const dstDay = new Date(2027, 2, 15, 12, 0, 0);
    const dayStart = localDayStartMs(dstDay);
    mockStepMetrics = Array.from({ length: 28 }, (_, index) =>
      stepMetric(localDayKeyPlusCalendarDays(dayStart, -(index + 1)), 6500)
    );

    const resolved = await NutritionTargetService.resolveForDay(goal, dstDay);

    expect(resolved.activity).toMatchObject({
      averageActivityEstimated: false,
      recordedDays: 28,
      averageActivity: 260,
      idleCalories: 2140,
    });
  });
});
