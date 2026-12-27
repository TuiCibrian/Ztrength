import { SETTINGS } from '@/constants/settingDefinitions';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';

import { settingsGetMock } from './settingsGetMock';

jest.mock('@/database/database-instance', () => ({
  database: { get: () => ({ query: () => ({ fetch: async () => [] }) }) },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), getDisableMinimumCalories: jest.fn() },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn(async () => ({ gender: 'male' })) },
}));
jest.mock('@/utils/dynamicNutritionTarget', () => ({ resolveDailyMacros: jest.fn() }));

const goal = {
  id: 'g1',
  targetMode: 'manual',
  totalCalories: 2200,
  protein: 160,
  carbs: 250,
  fats: 62,
  fiber: 30,
} as never;
const monday = new Date(2026, 11, 21);
const tuesday = new Date(2026, 11, 22);

function choose(trainingCarbDays: number[], minimumDisabled = false) {
  jest.mocked(SettingsService.get).mockImplementation(settingsGetMock({ trainingCarbDays }));
  jest.mocked(SettingsService.getDisableMinimumCalories).mockResolvedValue(minimumDisabled);
}

describe('NutritionTargetService.resolveForDay', () => {
  it('returns the goal untouched until training days are chosen', async () => {
    choose([...SETTINGS.trainingCarbDays.defaultValue]);

    expect(await NutritionTargetService.resolveForDay(goal, monday)).toEqual(
      await NutritionTargetService.resolve(goal, monday)
    );
  });

  it('raises carbs on a training day and lowers them on a rest day', async () => {
    choose([0, 2, 4]);

    expect(await NutritionTargetService.resolveForDay(goal, monday)).toMatchObject({
      dayKind: 'training',
      totalCalories: 2500,
      carbs: 325,
      protein: 160,
      fats: 62,
      fiber: 30,
    });
    expect(await NutritionTargetService.resolveForDay(goal, tuesday)).toMatchObject({
      dayKind: 'rest',
      totalCalories: 1976,
      carbs: 194,
      protein: 160,
    });
  });

  it('leaves the base target alone, which weekly decisions and goal edits read', async () => {
    choose([0, 2, 4]);

    const base = await NutritionTargetService.resolve(goal, monday);

    expect(base).toMatchObject({ totalCalories: 2200, carbs: 250 });
    expect(base.dayKind).toBeUndefined();
  });

  it('respects the calorie minimum unless the person turned it off', async () => {
    const low = { ...(goal as object), totalCalories: 1500 } as never;
    choose([0, 2, 4]);
    expect((await NutritionTargetService.resolveForDay(low, tuesday)).totalCalories).toBe(1500);

    choose([0, 2, 4], true);
    expect((await NutritionTargetService.resolveForDay(low, tuesday)).totalCalories).toBe(1276);
  });
});
