jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import { MealService } from '@/database/services/MealService';
import { mealPrep } from '@/services/mealPrep';
import { prepareRecord } from '@/services/mealPrepLedger';

const cookDate = '2026-12-20';

async function foodNamed(name: string): Promise<Food> {
  const existing = await database
    .get<Food>('foods')
    .query(Q.where('name', name), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  if (existing[0]) {
    return existing[0];
  }

  return database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = 100;
      record.protein = 5;
      record.carbs = 15;
      record.fat = 2;
      record.fiber = 1;
    })
  );
}

async function makeRecipe(name: string, ingredients: { name: string; grams: number }[]) {
  const foods = await Promise.all(ingredients.map(({ name: foodName }) => foodNamed(foodName)));
  const meal = await MealService.saveMeal(
    null,
    {
      name,
      description: '',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 4,
    },
    foods.map((food, index) => ({
      kind: 'food' as const,
      foodId: food.id,
      amount: ingredients[index].grams,
    }))
  );
  return { meal, foods };
}

describe('shopping payload extensions', () => {
  it('keeps a manually typed item and its chosen category in the payload', async () => {
    await mealPrep.saveShoppingItem({
      name: 'Milk',
      quantity: 1,
      unit: 'l',
      category: 'dairy',
    });
    const [saved] = await mealPrep.shoppingList();
    expect(saved).toMatchObject({
      name: 'Milk',
      quantity: 1,
      unit: 'l',
      category: 'dairy',
      manual: true,
      checked: false,
    });

    await mealPrep.saveShoppingItem({ ...saved, checked: true });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      category: 'dairy',
      checked: true,
    });

    await mealPrep.saveShoppingItem({ ...saved, category: 'drinks' });
    expect((await mealPrep.shoppingList())[0].category).toBe('drinks');

    await mealPrep.saveShoppingItem({ ...saved, category: null });
    expect((await mealPrep.shoppingList())[0].category).toBe('dairy');

    await expect(
      mealPrep.saveShoppingItem({
        name: 'Bread',
        quantity: 1,
        unit: 'pcs',
        category: 'unknown' as never,
      })
    ).rejects.toThrow('valid shopping category');
  });

  it('keeps a chosen category on an ingredient derived from a cook plan', async () => {
    const { meal } = await makeRecipe('Rice bowl', [{ name: 'Rice', grams: 800 }]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    const [item] = await mealPrep.shoppingList();
    expect(item).toMatchObject({ name: 'Rice', quantity: 800, manual: false });

    await mealPrep.saveShoppingItem({ ...item, category: 'pantry', checked: true });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Rice',
      quantity: 800,
      category: 'pantry',
      checked: true,
    });

    await mealPrep.saveShoppingItem({ ...item, category: 'pantry', checked: false });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      category: 'pantry',
      checked: false,
    });
  });

  it('adds recipe ingredients without a cook plan and sums repeated foods', async () => {
    const curry = await makeRecipe('Curry', [
      { name: 'Rice', grams: 160 },
      { name: 'Chicken', grams: 400 },
    ]);
    const fajitas = await makeRecipe('Fajitas', [
      { name: 'Rice', grams: 80 },
      { name: 'Pepper', grams: 200 },
    ]);

    const added = await mealPrep.addRecipeToShoppingList({ recipeId: curry.meal.id });
    expect(added).toMatchObject({
      recipeId: curry.meal.id,
      name: 'Curry',
      multiplier: 1,
    });
    expect(added.ingredients).toEqual(
      expect.arrayContaining([
        { foodId: curry.foods[0].id, name: 'Rice', grams: 160 },
        { foodId: curry.foods[1].id, name: 'Chicken', grams: 400 },
      ])
    );
    expect(added.ingredients).toHaveLength(2);
    await mealPrep.addRecipeToShoppingList({ recipeId: fajitas.meal.id });

    const list = await mealPrep.shoppingList();
    expect(list.find((item) => item.name === 'Rice')).toMatchObject({
      quantity: 240,
      unit: 'g',
      sources: expect.arrayContaining(['Curry', 'Fajitas']),
    });
    expect(list.find((item) => item.name === 'Chicken')).toMatchObject({
      quantity: 400,
      sources: ['Curry'],
    });
    expect(list.find((item) => item.name === 'Pepper')).toMatchObject({
      quantity: 200,
      sources: ['Fajitas'],
    });
    expect((await mealPrep.list()).cookPlans).toHaveLength(0);

    const again = await mealPrep.addRecipeToShoppingList({
      recipeId: curry.meal.id,
      multiplier: 2,
    });
    expect(again.id).toBe(added.id);
    expect(await mealPrep.shoppingRecipes()).toHaveLength(2);
    expect((await mealPrep.shoppingList()).find((item) => item.name === 'Rice')).toMatchObject({
      quantity: 400,
      sources: expect.arrayContaining(['Curry', 'Fajitas']),
    });

    await mealPrep.removeRecipeFromShoppingList(fajitas.meal.id);
    const afterRemove = await mealPrep.shoppingList();
    expect(afterRemove.find((item) => item.name === 'Pepper')).toBeUndefined();
    expect(afterRemove.find((item) => item.name === 'Rice')).toMatchObject({
      quantity: 320,
      sources: ['Curry'],
    });
    await expect(mealPrep.removeRecipeFromShoppingList(fajitas.meal.id)).rejects.toThrow(
      'not in the shopping list'
    );
  });

  it('combines a recipe added without a cook plan with the same ingredient from a cook plan', async () => {
    const curry = await makeRecipe('Curry', [{ name: 'Rice', grams: 160 }]);
    const other = await makeRecipe('Other curry', [{ name: 'Rice', grams: 240 }]);
    await mealPrep.saveCookPlan({
      recipeId: other.meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    await mealPrep.addRecipeToShoppingList({ recipeId: curry.meal.id });

    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Rice',
      quantity: 400,
      sources: expect.arrayContaining(['Curry', 'Other curry']),
    });
  });

  it('still reads old shopping payloads without a category', async () => {
    await database.write(async () => {
      const legacy = await prepareRecord('shopping', {
        id: 'legacy-item',
        name: 'Spinach',
        quantity: 2,
        unit: 'handfuls',
        sources: [],
        checked: false,
        manual: true,
      });
      await database.batch(legacy);
    });
    const legacyItem = (await mealPrep.shoppingList()).find((entry) => entry.id === 'legacy-item');
    expect(legacyItem).toMatchObject({
      name: 'Spinach',
      quantity: 2,
      unit: 'handfuls',
      manual: true,
    });
    expect(legacyItem?.category).toBe('produce');

    await mealPrep.saveShoppingItem({ ...legacyItem!, category: 'produce', checked: true });
    expect(
      (await mealPrep.shoppingList()).find((entry) => entry.id === 'legacy-item')
    ).toMatchObject({
      category: 'produce',
      checked: true,
      unit: 'handfuls',
    });
  });
});
