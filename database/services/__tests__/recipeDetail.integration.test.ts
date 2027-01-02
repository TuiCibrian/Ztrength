jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import { MealService } from '@/database/services/MealService';
import { loadRecipeDetail } from '@/services/recipeDetailLoad';
import { recipeBaseServings } from '@/utils/recipeDetail';

async function makeFood(name: string, calories: number) {
  return database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = calories;
      record.protein = 10;
      record.carbs = 20;
      record.fat = 5;
      record.fiber = 2;
    })
  );
}

describe('loadRecipeDetail', () => {
  it('loads recipe metadata, ordered steps, direct and nested ingredients', async () => {
    const chicken = await makeFood('Pechuga de pollo', 165);
    const tomato = await makeFood('Tomate', 18);
    const sauce = await MealService.saveMeal(
      null,
      {
        name: 'Salsa',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
        steps: [{ text: 'Picar el tomate' }],
      },
      [{ kind: 'food', foodId: tomato.id, amount: 100 }]
    );
    const curry = await MealService.saveMeal(
      null,
      {
        name: 'Pollo al curry',
        description: 'Receta de casa',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 2,
        totalMinutes: 35,
        difficulty: 'easy',
        steps: [
          { text: 'Dora el pollo en la sartén.', timerSeconds: 480 },
          { text: 'Añade la salsa y cocina.', timerSeconds: 300 },
        ],
      },
      [
        { kind: 'food', foodId: chicken.id, amount: 200 },
        { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 150 },
      ]
    );

    const detail = await loadRecipeDetail(curry.id);

    expect(detail).not.toBeNull();
    expect(detail?.meal.name).toBe('Pollo al curry');
    expect(detail?.meal.recipeServingsCount).toBe(2);
    expect(detail ? recipeBaseServings(detail.meal) : 0).toBe(2);
    expect(detail?.meal.totalMinutes).toBe(35);
    expect(detail?.meal.difficulty).toBe('easy');
    expect(detail?.steps.map(({ text, timerSeconds }) => ({ text, timerSeconds }))).toEqual([
      { text: 'Dora el pollo en la sartén.', timerSeconds: 480 },
      { text: 'Añade la salsa y cocina.', timerSeconds: 300 },
    ]);
    expect(detail?.ingredients).toHaveLength(2);
    expect(detail?.ingredients[0]).toMatchObject({
      kind: 'food',
      name: 'Pechuga de pollo',
      grams: 200,
      isDeleted: false,
    });
    expect(detail?.ingredients[1]).toMatchObject({
      kind: 'subrecipe',
      name: 'Salsa',
      grams: 150,
      subrecipeMealId: sauce.id,
      isDeleted: false,
    });
    const nested = detail?.ingredients[1];
    expect(nested?.kind === 'subrecipe' && nested.children).toEqual([
      expect.objectContaining({ kind: 'food', name: 'Tomate', grams: 100 }),
    ]);
    expect(detail?.nutrients.calories).toBe(165 * 2 + 18 * 1.5);
  });

  it('reads an old recipe without the new data and returns null for missing or deleted ones', async () => {
    const oats = await makeFood('Avena', 380);
    const oldMeal = await MealService.saveMeal(
      null,
      {
        name: 'Avena con leche',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
      },
      [{ kind: 'food', foodId: oats.id, amount: 50 }]
    );

    const detail = await loadRecipeDetail(oldMeal.id);
    expect(detail?.meal.totalMinutes ?? null).toBeNull();
    expect(detail?.meal.difficulty ?? null).toBeNull();
    expect(detail?.steps).toEqual([]);
    expect(detail?.ingredients).toHaveLength(1);

    expect(await loadRecipeDetail('missing-meal')).toBeNull();
    await MealService.deleteMeal(oldMeal.id);
    expect(await loadRecipeDetail(oldMeal.id)).toBeNull();
  });
});
