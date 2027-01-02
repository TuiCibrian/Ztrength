import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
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

const lowGoal = {
  id: 'g2',
  targetMode: 'manual',
  totalCalories: 1600,
  protein: 130,
  carbs: 180,
  fats: 50,
  fiber: 25,
} as never;

const midGoal = {
  id: 'g4',
  targetMode: 'manual',
  totalCalories: 1900,
  protein: 140,
  carbs: 250,
  fats: 60,
  fiber: 25,
} as never;

const monday = new Date(2027, 0, 4, 12, 0, 0);
const tuesday = new Date(2027, 0, 5, 12, 0, 0);
const thursday = new Date(2026, 11, 31, 12, 0, 0);
const friday = new Date(2027, 0, 1, 12, 0, 0);
const saturday = new Date(2027, 0, 2, 12, 0, 0);
const sunday = new Date(2027, 0, 3, 12, 0, 0);
const week = Array.from({ length: 7 }, (_, index) => new Date(2027, 0, 4 + index, 12, 0, 0));

function configure({
  weekendCalorieExtra = 0,
  weekendCalorieEnabledFrom = '',
  trainingCarbDays = [],
  activityTarget = false,
  activityTargetSteps = true,
  intuitiveEatingMode = false,
  disableMinimumCalories = false,
}: {
  weekendCalorieExtra?: number;
  weekendCalorieEnabledFrom?: string;
  trainingCarbDays?: number[];
  activityTarget?: boolean;
  activityTargetSteps?: boolean;
  intuitiveEatingMode?: boolean;
  disableMinimumCalories?: boolean;
} = {}) {
  jest.mocked(SettingsService.get).mockImplementation(
    settingsGetMock({
      weekendCalorieExtra,
      weekendCalorieEnabledFrom,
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
  const dayStart = localDayStartMs(saturday);
  return Array.from({ length: days }, (_, index) =>
    stepMetric(localDayKeyPlusCalendarDays(dayStart, -(index + 1)), averageStepsPerDay)
  );
}

function weekStepMetrics(stepsPerDay: number) {
  const mondayStart = localDayStartMs(monday);
  return Array.from({ length: 35 }, (_, index) =>
    stepMetric(localDayKeyPlusCalendarDays(mondayStart, index - 28), stepsPerDay)
  );
}

async function resolveWeek(goalValue: Parameters<typeof NutritionTargetService.resolveForDay>[0]) {
  return Promise.all(week.map((day) => NutritionTargetService.resolveForDay(goalValue, day)));
}

function completedWorkout() {
  const startedAt = new Date(2027, 0, 2, 10, 0, 0).getTime();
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
  };
}

describe('NutritionTargetService weekend calories', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWorkoutLogs = [];
    mockStepMetrics = [];
    mockWeightMetric = { getDecrypted: async () => ({ value: 70, unit: 'kg' }) };
    configure();
  });

  it('stays off by default', async () => {
    expect(await NutritionTargetService.resolveForDay(goal, monday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
    expect(await NutritionTargetService.resolveForDay(goal, saturday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
  });

  it('gives 2280 on weekdays and 2700 on the weekend with the same week total', async () => {
    configure({ weekendCalorieExtra: 300 });

    const weekday = await NutritionTargetService.resolveForDay(goal, monday);
    const fridayResult = await NutritionTargetService.resolveForDay(goal, friday);
    const saturdayResult = await NutritionTargetService.resolveForDay(goal, saturday);
    const sundayResult = await NutritionTargetService.resolveForDay(goal, sunday);

    expect(weekday).toMatchObject({
      totalCalories: 2280,
      protein: 165,
      carbs: 236,
      fats: 75,
      fiber: 30,
    });
    expect(fridayResult).toMatchObject({ totalCalories: 2280, carbs: 236 });
    expect(saturdayResult).toMatchObject({
      totalCalories: 2700,
      protein: 165,
      carbs: 341,
      fats: 75,
      fiber: 30,
    });
    expect(sundayResult).toMatchObject({ totalCalories: 2700, carbs: 341 });
    expect(weekday.totalCalories * 5 + saturdayResult.totalCalories * 2).toBe(2400 * 7);
    const details = await NutritionTargetService.resolveForDayDetails(goal, saturday);
    expect(details.base).toMatchObject({ totalCalories: 2400, carbs: 266 });
    expect(details.resolved).toMatchObject({ totalCalories: 2700, carbs: 341 });
  });

  it('stops at the minimum calorie floor', async () => {
    configure({ weekendCalorieExtra: 300 });

    const weekday = await NutritionTargetService.resolveForDay(lowGoal, monday);
    const sundayResult = await NutritionTargetService.resolveForDay(lowGoal, sunday);

    expect(weekday).toMatchObject({ totalCalories: 1500, carbs: 155, protein: 130 });
    expect(sundayResult).toMatchObject({ totalCalories: 1850, carbs: 242.5 });
    expect(weekday.totalCalories * 5 + sundayResult.totalCalories * 2).toBe(1600 * 7);
  });

  it('uses the full extra when the minimum floor is disabled', async () => {
    configure({ weekendCalorieExtra: 300, disableMinimumCalories: true });
    const base = {
      id: 'g3',
      targetMode: 'manual',
      totalCalories: 1500,
      protein: 120,
      carbs: 180,
      fats: 45,
      fiber: 25,
    } as never;

    expect(await NutritionTargetService.resolveForDay(base, monday)).toMatchObject({
      totalCalories: 1380,
      carbs: 150,
    });
    expect(await NutritionTargetService.resolveForDay(base, saturday)).toMatchObject({
      totalCalories: 1800,
      carbs: 255,
    });
  });

  it('leaves days closed before it was turned on unchanged', async () => {
    configure({ weekendCalorieExtra: 300, weekendCalorieEnabledFrom: '2027-01-01' });

    expect(await NutritionTargetService.resolveForDay(goal, thursday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
    expect(await NutritionTargetService.resolveForDay(goal, friday)).toMatchObject({
      totalCalories: 2280,
      carbs: 236,
    });
    expect(await NutritionTargetService.resolveForDay(goal, saturday)).toMatchObject({
      totalCalories: 2700,
      carbs: 341,
    });
  });

  it('is unavailable with intuitive eating', async () => {
    configure({ weekendCalorieExtra: 300, intuitiveEatingMode: true });

    expect(await NutritionTargetService.resolveForDay(goal, saturday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
  });

  it('leaves resolve unchanged for the goal card, Weekly Review and measured expenditure', async () => {
    configure({ weekendCalorieExtra: 300 });

    expect(await NutritionTargetService.resolve(goal, saturday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
    expect(await NutritionTargetService.resolve(goal, monday)).toMatchObject({
      totalCalories: 2400,
      carbs: 266,
    });
  });

  it('applies before the v11 activity adjustment', async () => {
    configure({ weekendCalorieExtra: 300, activityTarget: true });
    mockStepMetrics = [...historySteps(6500), stepMetric(localDayStartMs(saturday), 4750)];
    mockWorkoutLogs = [completedWorkout()];

    const resolved = await NutritionTargetService.resolveForDay(goal, saturday);

    expect(resolved).toMatchObject({
      totalCalories: 2940,
      protein: 165,
      carbs: 401,
      fats: 75,
      fiber: 30,
    });
    expect(resolved.activity).toMatchObject({
      idleCalories: 2440,
      averageActivity: 260,
      todayActivity: 500,
      deltaFromIdleCalories: 500,
      deltaFromIdleCarbs: 125,
      deltaCalories: 240,
      deltaCarbs: 60,
    });
  });

  it('takes the training-day carb shift from the base target and adds the weekend extra', async () => {
    configure({ weekendCalorieExtra: 300, trainingCarbDays: [0] });

    const trainingDay = await NutritionTargetService.resolveForDay(goal, monday);
    const restDay = await NutritionTargetService.resolveForDay(goal, tuesday);

    expect(trainingDay).toMatchObject({
      dayKind: 'training',
      totalCalories: 2592,
      carbs: 314,
      protein: 165,
      fats: 75,
      fiber: 30,
    });
    expect(restDay).toMatchObject({
      dayKind: 'rest',
      totalCalories: 2228,
      carbs: 223,
    });
  });

  it('keeps the whole week adding up with training on Monday', async () => {
    configure({ weekendCalorieExtra: 300, trainingCarbDays: [0] });

    const days = await resolveWeek(goal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      2592, 2228, 2228, 2228, 2228, 2648, 2648,
    ]);
    expect(days.map((day) => day.carbs)).toEqual([314, 223, 223, 223, 223, 328, 328]);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(16800);
  });

  it('keeps the whole week adding up with training on Saturday', async () => {
    configure({ weekendCalorieExtra: 300, trainingCarbDays: [5] });

    const days = await resolveWeek(goal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      2228, 2228, 2228, 2228, 2228, 3012, 2648,
    ]);
    expect(days.map((day) => day.carbs)).toEqual([223, 223, 223, 223, 223, 419, 328]);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(16800);
  });

  it('keeps the whole week adding up with training on Monday and Saturday', async () => {
    configure({ weekendCalorieExtra: 300, trainingCarbDays: [0, 5] });

    const days = await resolveWeek(goal);

    expect(days.map((day) => day.dayKind)).toEqual([
      'training',
      'rest',
      'rest',
      'rest',
      'rest',
      'training',
      'rest',
    ]);
    expect(days.map((day) => day.totalCalories)).toEqual([
      2592, 2152, 2156, 2156, 2156, 3012, 2576,
    ]);
    expect(days.map((day) => day.carbs)).toEqual([314, 204, 205, 205, 205, 419, 310]);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(16800);
  });

  it('keeps the whole week adding up with the activity target and weekend calories', async () => {
    configure({ weekendCalorieExtra: 300, activityTarget: true, trainingCarbDays: [0, 5] });
    mockStepMetrics = weekStepMetrics(6500);

    const days = await resolveWeek(goal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      2280, 2280, 2280, 2280, 2280, 2700, 2700,
    ]);
    expect(days.map((day) => day.carbs)).toEqual([236, 236, 236, 236, 236, 341, 341]);
    expect(days.every((day) => day.dayKind === undefined)).toBe(true);
    expect(days.every((day) => day.activity !== undefined)).toBe(true);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(16800);
  });

  it('keeps every day above the minimum with training and weekend calories together', async () => {
    configure({ weekendCalorieExtra: 1000, trainingCarbDays: [0, 2, 4] });

    const days = await resolveWeek(midGoal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      2040, 1512, 2040, 1516, 2040, 2076, 2076,
    ]);
    expect(days.map((day) => day.carbs)).toEqual([285, 153, 285, 154, 285, 294, 294]);
    expect(days.every((day) => day.totalCalories >= 1500)).toBe(true);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(1900 * 7);
  });

  it('keeps weekdays above the minimum when only weekend days train', async () => {
    configure({ weekendCalorieExtra: 1000, trainingCarbDays: [5, 6] });

    const days = await resolveWeek(midGoal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      1500, 1500, 1500, 1500, 1500, 2900, 2900,
    ]);
    expect(days.every((day) => day.totalCalories >= 1500)).toBe(true);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(1900 * 7);
  });

  it('uses the full extra with training days when the minimum is disabled', async () => {
    configure({
      weekendCalorieExtra: 1000,
      trainingCarbDays: [0, 2, 4],
      disableMinimumCalories: true,
    });

    const days = await resolveWeek(midGoal);

    expect(days.map((day) => day.totalCalories)).toEqual([
      1800, 1272, 1800, 1276, 1800, 2676, 2676,
    ]);
    expect(days.reduce((sum, day) => sum + day.totalCalories, 0)).toBe(1900 * 7);
  });
});
