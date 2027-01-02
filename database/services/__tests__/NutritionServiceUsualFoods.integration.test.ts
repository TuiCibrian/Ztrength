jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';

const TARGET_DAY = new Date(2027, 0, 7);
const NOW = new Date(2027, 0, 7, 19, 0);

function dayAt(daysAgo: number, hour = 19): Date {
  const date = new Date(TARGET_DAY);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function createFood(name: string, calories: number): Promise<Food> {
  return database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = name;
      food.source = 'app';
      food.calories = calories;
      food.protein = 10;
      food.carbs = 10;
      food.fat = 5;
      food.fiber = 1;
      food.micros = {};
      food.isAiGenerated = false;
      food.isFavorite = false;
      food.createdAt = Date.now();
      food.updatedAt = Date.now();
    })
  );
}

async function logFood(
  food: Food,
  options: {
    daysAgo?: number;
    hour?: number;
    mealType?: MealType;
    amount?: number;
    groupId?: string;
    loggedMealName?: string;
  } = {}
) {
  const [created] = await NutritionService.logFoods([
    {
      foodId: food.id,
      date: dayAt(options.daysAgo ?? 0, options.hour ?? 19),
      mealType: options.mealType ?? 'dinner',
      amount: options.amount ?? 100,
      groupId: options.groupId,
      loggedMealName: options.loggedMealName,
    },
  ]);
  return created;
}

describe('NutritionService usual foods', () => {
  beforeEach(async () => {
    await database.write(() => database.unsafeResetDatabase());
  });

  it('returns usual and recent foods with the most repeated amount and live foods only', async () => {
    const chicken = await createFood('Chicken', 200);
    const rice = await createFood('Rice', 130);
    const banana = await createFood('Banana', 89);
    const ghost = await createFood('Ghost', 500);

    for (const daysAgo of [0, 1, 2, 3]) {
      await logFood(chicken, { daysAgo, amount: 120 });
    }
    await logFood(chicken, { daysAgo: 4, amount: 150 });
    await logFood(rice, { daysAgo: 0, amount: 80 });
    await logFood(rice, { daysAgo: 1, amount: 80 });
    await logFood(rice, { daysAgo: 2, amount: 200 });
    await logFood(banana, { daysAgo: 0, amount: 118 });
    for (const daysAgo of [0, 1, 2, 3]) {
      await logFood(ghost, { daysAgo, amount: 100 });
    }
    await ghost.markAsDeleted();

    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });

    expect(choices.hasEnoughHistory).toBe(true);
    expect(choices.usual.map((item) => item.name)).toEqual(['Chicken', 'Rice', 'Banana']);
    expect(choices.usual[0]).toMatchObject({
      foodId: chicken.id,
      amount: 120,
      gramWeight: 120,
      calories: 240,
      perServing: false,
    });
    expect(choices.recent).toEqual([]);
    expect(choices.usual[0]?.amount).toBe(120);
    expect(choices.usual.map((item) => item.name)).not.toContain('Ghost');
    expect(choices.recent.map((item) => item.name)).not.toContain('Ghost');
  });

  it('keeps only recent foods that are not already shown above', async () => {
    const usualFoods = await Promise.all([
      createFood('Usual A', 200),
      createFood('Usual B', 180),
      createFood('Usual C', 160),
    ]);
    const unique = await createFood('Unique', 90);
    for (const food of usualFoods) {
      for (const daysAgo of [3, 4, 5]) {
        await logFood(food, { daysAgo, amount: 120 });
      }
    }
    await logFood(unique, { daysAgo: 0, amount: 50 });

    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });

    expect(choices.usual.map((item) => item.name)).not.toContain('Unique');
    expect(choices.recent.map((item) => item.name)).toEqual(['Unique']);
  });

  it('hides usual and together suggestions when the meal has little history but keeps recent foods', async () => {
    const chicken = await createFood('Chicken', 200);
    await logFood(chicken, { daysAgo: 0, amount: 120 });
    await logFood(chicken, { daysAgo: 1, amount: 120 });

    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });

    expect(choices.hasEnoughHistory).toBe(false);
    expect(choices.usual).toEqual([]);
    expect(choices.together).toEqual([]);
    expect(choices.recent.map((item) => item.name)).toEqual(['Chicken']);
    expect(choices.weekday).toBe(TARGET_DAY.getDay());
  });

  it('builds maximal together sets and shows a saved meal logged as its group as that meal', async () => {
    const chicken = await createFood('Chicken', 165);
    const rice = await createFood('Rice', 130);
    const oil = await createFood('Oil', 884);
    const bread = await createFood('Bread', 250);
    const turkey = await createFood('Turkey', 145);

    for (const daysAgo of [0, 1, 2]) {
      await logFood(chicken, { daysAgo, amount: 200 });
      await logFood(rice, { daysAgo, amount: 80 });
      await logFood(oil, { daysAgo, amount: 10 });
    }
    await logFood(chicken, { daysAgo: 3, amount: 200 });
    await logFood(rice, { daysAgo: 3, amount: 80 });

    const meal = await MealService.saveMeal(
      null,
      {
        name: 'Sandwich',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
      },
      [
        { kind: 'food', foodId: bread.id, amount: 100 },
        { kind: 'food', foodId: turkey.id, amount: 100 },
      ]
    );
    for (const daysAgo of [4, 5, 6]) {
      await logFood(bread, {
        daysAgo,
        amount: 100,
        groupId: meal.id,
        loggedMealName: meal.name,
      });
      await logFood(turkey, {
        daysAgo,
        amount: 100,
        groupId: meal.id,
        loggedMealName: meal.name,
      });
    }

    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });

    const foodsSet = choices.together.find((item) => item.kind === 'foods');
    expect(choices.together).toHaveLength(2);
    expect(foodsSet).toMatchObject({
      kind: 'foods',
      names: ['Chicken', 'Rice', 'Oil'],
      foodCount: 3,
      calories: 200 * 1.65 + 80 * 1.3 + 10 * 8.84,
    });

    const mealChoice = choices.together.find(
      (item): item is Extract<typeof item, { kind: 'meal' }> => item.kind === 'meal'
    );
    expect(mealChoice).toMatchObject({
      kind: 'meal',
      mealId: meal.id,
      name: 'Sandwich',
      foodCount: 2,
    });
    expect(mealChoice?.calories).toBeCloseTo(100 * 2.5 + 100 * 1.45);

    const logged = await NutritionService.logUsualChoice(foodsSet!, {
      mealType: 'dinner',
      date: TARGET_DAY,
      displayName: 'Chicken, rice and oil',
      now: NOW,
    });
    expect(logged).toHaveLength(3);
    expect(new Set(logged.map((entry) => entry.groupId)).size).toBe(1);
    expect(logged.every((entry) => entry.loggedMealName === 'Chicken, rice and oil')).toBe(true);
    expect(logged.every((entry) => entry.type === 'dinner')).toBe(true);

    const loggedMeal = await NutritionService.logUsualChoice(mealChoice!, {
      mealType: 'dinner',
      date: TARGET_DAY,
      displayName: 'Sandwich',
      now: NOW,
    });
    expect(loggedMeal).toHaveLength(2);
    expect(loggedMeal.every((entry) => entry.groupId === meal.id)).toBe(true);
    expect(loggedMeal.every((entry) => entry.loggedMealName === 'Sandwich')).toBe(true);

    await NutritionService.deleteNutritionLogsBatch(logged);
    expect(logged.every((entry) => Boolean(entry.deletedAt))).toBe(true);
  });

  it('does not show a saved meal logged as a group fewer than three days', async () => {
    const bread = await createFood('Bread', 250);
    const turkey = await createFood('Turkey', 145);
    const meal: Meal = await MealService.saveMeal(
      null,
      {
        name: 'Sandwich',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
      },
      [
        { kind: 'food', foodId: bread.id, amount: 100 },
        { kind: 'food', foodId: turkey.id, amount: 100 },
      ]
    );
    for (const daysAgo of [0, 1]) {
      await logFood(bread, { daysAgo, groupId: meal.id, loggedMealName: meal.name });
      await logFood(turkey, { daysAgo, groupId: meal.id, loggedMealName: meal.name });
      await logFood(bread, { daysAgo: daysAgo + 2, amount: 100 });
      await logFood(turkey, { daysAgo: daysAgo + 2, amount: 100 });
    }
    await logFood(bread, { daysAgo: 4 });
    await logFood(turkey, { daysAgo: 4 });

    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });

    expect(choices.together.some((item) => item.kind === 'meal')).toBe(false);
  });

  it('logs a single usual food at its usual amount and keeps working on a future day', async () => {
    const chicken = await createFood('Chicken', 200);
    for (const daysAgo of [0, 1, 2]) {
      await logFood(chicken, { daysAgo, amount: 120 });
    }
    const choices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });
    const usual = choices.usual[0];
    expect(usual.amount).toBe(120);

    const logged = await NutritionService.logUsualChoice(usual, {
      mealType: 'dinner',
      date: TARGET_DAY,
      now: NOW,
    });
    expect(logged).toHaveLength(1);
    expect(logged[0].amount).toBe(120);

    const futureDay = new Date(2027, 0, 20);
    const futureChoices = await NutritionService.getUsualFoodChoices({
      mealType: 'dinner',
      date: futureDay,
      now: NOW,
    });
    expect(futureChoices.hasEnoughHistory).toBe(true);
    expect(futureChoices.usual[0].name).toBe('Chicken');
  });
});
