jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealStep from '@/database/models/MealStep';
import { MealService, type SaveMealFields } from '@/database/services/MealService';

async function makeFood(name = 'Rice') {
  return database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = 130;
      record.protein = 3;
      record.carbs = 28;
      record.fat = 0.3;
      record.fiber = 0.4;
    })
  );
}

const fields = (patch: Partial<SaveMealFields> = {}): SaveMealFields => ({
  name: 'Curry',
  description: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 2,
  ...patch,
});

async function liveSteps(mealId: string) {
  return database
    .get<MealStep>('meal_steps')
    .query(Q.where('meal_id', mealId), Q.where('deleted_at', Q.eq(null)))
    .fetch();
}

describe('recipe steps, time and difficulty', () => {
  it('saves ordered steps with timers and optional recipe metadata', async () => {
    const food = await makeFood();
    const meal = await MealService.saveMeal(
      null,
      fields({
        totalMinutes: 35,
        difficulty: 'medium',
        steps: [
          { text: '  Start the rice  ', timerSeconds: 600 },
          { text: 'Simmer the curry', timerSeconds: null },
        ],
      }),
      [{ kind: 'food', foodId: food.id, amount: 200 }]
    );

    expect(meal.totalMinutes).toBe(35);
    expect(meal.difficulty).toBe('medium');
    const steps = await MealService.getMealSteps(meal.id);
    expect(
      steps.map(({ stepOrder, text, timerSeconds }) => ({
        stepOrder,
        text,
        timerSeconds: timerSeconds ?? null,
      }))
    ).toEqual([
      { stepOrder: 0, text: 'Start the rice', timerSeconds: 600 },
      { stepOrder: 1, text: 'Simmer the curry', timerSeconds: null },
    ]);
  });

  it('reorders, updates and soft-deletes steps without touching omitted metadata', async () => {
    const food = await makeFood();
    const meal = await MealService.saveMeal(
      null,
      fields({
        totalMinutes: 20,
        difficulty: 'easy',
        steps: [{ text: 'One', timerSeconds: 60 }, { text: 'Two' }, { text: 'Three' }],
      }),
      [{ kind: 'food', foodId: food.id, amount: 200 }]
    );
    const [one, two, three] = await MealService.getMealSteps(meal.id);

    const updated = await MealService.saveMeal(
      meal.id,
      fields({
        steps: [
          { id: three.id, text: 'Three first' },
          { id: one.id, text: 'One changed', timerSeconds: 120 },
          { text: 'Four' },
        ],
      }),
      [{ kind: 'food', foodId: food.id, amount: 200 }]
    );
    expect(updated.totalMinutes).toBe(20);
    expect(updated.difficulty).toBe('easy');
    const reordered = await MealService.getMealSteps(meal.id);
    expect(
      reordered.map(({ id, stepOrder, text, timerSeconds }) => ({
        id: id === three.id ? 'three' : id === one.id ? 'one' : 'new',
        stepOrder,
        text,
        timerSeconds: timerSeconds ?? null,
      }))
    ).toEqual([
      { id: 'three', stepOrder: 0, text: 'Three first', timerSeconds: null },
      { id: 'one', stepOrder: 1, text: 'One changed', timerSeconds: 120 },
      { id: 'new', stepOrder: 2, text: 'Four', timerSeconds: null },
    ]);
    const all = await database
      .get<MealStep>('meal_steps')
      .query(Q.where('meal_id', meal.id))
      .fetch();
    const deleted = all.find((step) => step.id === two.id);
    expect(deleted?.deletedAt).toBeGreaterThan(0);

    const cleared = await MealService.saveMeal(
      meal.id,
      fields({ totalMinutes: null, difficulty: null, steps: [] }),
      [{ kind: 'food', foodId: food.id, amount: 200 }]
    );
    expect(cleared.totalMinutes ?? null).toBeNull();
    expect(cleared.difficulty ?? null).toBeNull();
    expect(await liveSteps(meal.id)).toHaveLength(0);
  });

  it('rejects invalid recipe values before saving', async () => {
    const food = await makeFood();
    const ingredients = [{ kind: 'food' as const, foodId: food.id, amount: 100 }];
    await expect(
      MealService.saveMeal(null, fields({ difficulty: 'extreme' as never }), ingredients)
    ).rejects.toThrow('valid recipe difficulty');
    await expect(
      MealService.saveMeal(null, fields({ totalMinutes: 0 }), ingredients)
    ).rejects.toThrow('valid recipe time');
    await expect(
      MealService.saveMeal(null, fields({ totalMinutes: 1441 }), ingredients)
    ).rejects.toThrow('valid recipe time');
    await expect(
      MealService.saveMeal(null, fields({ steps: [{ text: '  ' }] }), ingredients)
    ).rejects.toThrow('valid step');
    await expect(
      MealService.saveMeal(
        null,
        fields({ steps: [{ text: 'Stir', timerSeconds: 0 }] }),
        ingredients
      )
    ).rejects.toThrow('valid step timer');
    await expect(
      MealService.saveMeal(
        null,
        fields({ steps: Array.from({ length: 101 }, (_, index) => ({ text: `Step ${index}` })) }),
        ingredients
      )
    ).rejects.toThrow('Too many recipe steps');
    expect(await database.get('meals').query().fetch()).toHaveLength(0);
  });

  it('duplicates and deletes steps with their recipe', async () => {
    const food = await makeFood();
    const meal = await MealService.saveMeal(
      null,
      fields({
        totalMinutes: 25,
        difficulty: 'hard',
        steps: [{ text: 'Chop', timerSeconds: 300 }, { text: 'Fry' }],
      }),
      [{ kind: 'food', foodId: food.id, amount: 100 }]
    );

    const copy = await MealService.duplicateMeal(meal.id);
    expect(copy.totalMinutes).toBe(25);
    expect(copy.difficulty).toBe('hard');
    const copiedSteps = await MealService.getMealSteps(copy.id);
    expect(copiedSteps).toHaveLength(2);
    expect(copiedSteps[0].id).not.toBe((await MealService.getMealSteps(meal.id))[0].id);
    expect(copiedSteps.map((step) => step.text)).toEqual(['Chop', 'Fry']);
    expect(copiedSteps.map((step) => step.timerSeconds ?? null)).toEqual([300, null]);

    await MealService.deleteMeal(meal.id);
    expect(await MealService.getMealSteps(meal.id)).toEqual([]);
    const deletedMeal = await database.get<Meal>('meals').find(meal.id);
    expect(deletedMeal.deletedAt).toBeGreaterThan(0);
    const originalRows = await database
      .get<MealStep>('meal_steps')
      .query(Q.where('meal_id', meal.id))
      .fetch();
    expect(originalRows.every((row) => row.deletedAt != null)).toBe(true);
    expect(await MealService.getMealSteps(copy.id)).toHaveLength(2);
  });

  it('keeps old recipes readable without steps, time or difficulty', async () => {
    const food = await makeFood();
    const meal = await MealService.saveMeal(null, fields(), [
      { kind: 'food', foodId: food.id, amount: 100 },
    ]);

    expect(meal.totalMinutes ?? null).toBeNull();
    expect(meal.difficulty ?? null).toBeNull();
    expect(await MealService.getMealSteps(meal.id)).toEqual([]);
    await MealService.updateMealDetails(meal.id, { totalMinutes: 12, difficulty: 'easy' });
    const updated = await database.get<Meal>('meals').find(meal.id);
    expect(updated.totalMinutes).toBe(12);
    expect(updated.difficulty).toBe('easy');
  });
});
