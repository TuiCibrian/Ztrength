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

const cookDate = '2026-12-20';

async function foodNamed(name: string, gramsPerMl?: number): Promise<Food> {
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
      if (gramsPerMl !== undefined) {
        record.gramsPerMl = gramsPerMl;
      }
    })
  );
}

type TestIngredient = {
  name: string;
  grams: number;
  unit?: string;
  quantity?: number;
  gramsPerMl?: number;
};

async function makeRecipe(name: string, ingredients: TestIngredient[]) {
  const foods = await Promise.all(
    ingredients.map(({ name: foodName, gramsPerMl }) => foodNamed(foodName, gramsPerMl))
  );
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
      ...(ingredients[index].unit && ingredients[index].quantity !== undefined
        ? {
            enteredUnit: ingredients[index].unit,
            enteredAmount: ingredients[index].quantity,
          }
        : {}),
    }))
  );
  return { meal, foods };
}

describe('shopping list for recipes, categories and clearing', () => {
  it('sums the same food across recipes and keeps two amounts when units do not convert', async () => {
    const chicken = await makeRecipe('Curry chicken', [{ name: 'Chicken', grams: 400 }]);
    const fajitas = await makeRecipe('Fajitas chicken', [{ name: 'Chicken', grams: 300 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: chicken.meal.id });
    await mealPrep.addRecipeToShoppingList({ recipeId: fajitas.meal.id });
    const chickenItem = (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken');
    expect(chickenItem).toMatchObject({
      quantity: 700,
      unit: 'g',
      sources: expect.arrayContaining(['Curry chicken', 'Fajitas chicken']),
    });
    expect(chickenItem?.category).toBe('meat_fish');
    expect((await mealPrep.list()).cookPlans).toHaveLength(0);

    const milkA = await makeRecipe('Milk A', [
      { name: 'Milk', grams: 200, unit: 'ml', quantity: 200, gramsPerMl: 1 },
    ]);
    const milkB = await makeRecipe('Milk B', [{ name: 'Milk', grams: 100 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: milkA.meal.id });
    const savedRecipe = (await mealPrep.shoppingRecipes()).find(
      (recipe) => recipe.recipeId === milkA.meal.id
    );
    expect(savedRecipe?.ingredients).toEqual([
      expect.objectContaining({ name: 'Milk', quantity: 200, unit: 'ml', grams: 200 }),
    ]);
    await mealPrep.addRecipeToShoppingList({ recipeId: milkB.meal.id });
    const milkItem = (await mealPrep.shoppingList()).find((item) => item.name === 'Milk');
    expect(milkItem?.amounts).toBeUndefined();
    expect(milkItem?.quantity).toBe(300);
    expect(['g', 'ml']).toContain(milkItem?.unit);

    const coconutA = await makeRecipe('Coconut A', [
      { name: 'Coconut milk', grams: 200, unit: 'ml', quantity: 200 },
    ]);
    const coconutB = await makeRecipe('Coconut B', [{ name: 'Coconut milk', grams: 100 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: coconutA.meal.id });
    await mealPrep.addRecipeToShoppingList({ recipeId: coconutB.meal.id });
    const coconutItem = (await mealPrep.shoppingList()).find(
      (item) => item.name === 'Coconut milk'
    );
    expect(coconutItem?.amounts).toHaveLength(2);
    expect(coconutItem?.amounts).toEqual(
      expect.arrayContaining([
        { quantity: 200, unit: 'ml' },
        { quantity: 100, unit: 'g' },
      ])
    );
  });

  it('adds up or replaces a recipe added twice with servings', async () => {
    const oats = await makeRecipe('Oat bowl', [{ name: 'Oats', grams: 100 }]);
    const first = await mealPrep.addRecipeToShoppingList({ recipeId: oats.meal.id });
    expect(first.multiplier).toBe(1);
    const added = await mealPrep.addRecipeToShoppingList({
      recipeId: oats.meal.id,
      multiplier: 1,
      mode: 'add',
    });
    expect(added.multiplier).toBe(2);
    expect((await mealPrep.shoppingList()).find((item) => item.name === 'Oats')).toMatchObject({
      quantity: 200,
      unit: 'g',
    });
    const replaced = await mealPrep.addRecipeToShoppingList({
      recipeId: oats.meal.id,
      multiplier: 1,
      mode: 'replace',
    });
    expect(replaced.multiplier).toBe(1);
    expect((await mealPrep.shoppingList()).find((item) => item.name === 'Oats')?.quantity).toBe(
      100
    );
    await mealPrep.addRecipeToShoppingList({
      recipeId: oats.meal.id,
      multiplier: 0.5,
      mode: 'add',
    });
    expect((await mealPrep.shoppingList()).find((item) => item.name === 'Oats')?.quantity).toBe(
      150
    );
  });

  it('remembers a changed category for that food across recipes and lists', async () => {
    const { meal, foods } = await makeRecipe('Chicken dinner', [{ name: 'Chicken', grams: 200 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    const [item] = await mealPrep.shoppingList();
    expect(item.category).toBe('meat_fish');
    await mealPrep.saveShoppingItem({ ...item, category: 'pantry' });
    expect((await mealPrep.shoppingList())[0].category).toBe('pantry');

    await mealPrep.removeRecipeFromShoppingList(meal.id);
    expect(await mealPrep.shoppingList()).toEqual([]);
    const other = await MealService.saveMeal(
      null,
      {
        name: 'Chicken salad',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 2,
      },
      [{ kind: 'food', foodId: foods[0].id, amount: 150 }]
    );
    await mealPrep.addRecipeToShoppingList({ recipeId: other.id });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Chicken',
      category: 'pantry',
      sources: ['Chicken salad'],
    });
    await mealPrep.saveShoppingItem({ name: 'Bananas', quantity: 1, unit: 'pcs' });
    await mealPrep.saveShoppingItem({ name: 'Mystery item', quantity: 1, unit: 'pcs' });
    const manual = await mealPrep.shoppingList();
    expect(manual.find((entry) => entry.name === 'Bananas')?.category).toBe('produce');
    expect(manual.find((entry) => entry.name === 'Mystery item')?.category).toBe('other');
  });

  it('keeps a ticked shopping item unchanged when its recipe changes later', async () => {
    const { meal, foods } = await makeRecipe('Rice bowl', [{ name: 'Rice', grams: 200 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    const [item] = await mealPrep.shoppingList();
    await mealPrep.saveShoppingItem({ ...item, checked: true });
    await MealService.saveMeal(
      meal.id,
      {
        name: 'Rice bowl changed',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 4,
      },
      [{ kind: 'food', foodId: foods[0].id, amount: 300 }]
    );

    const afterEdit = (await mealPrep.shoppingList()).find((entry) => entry.name === 'Rice');
    expect(afterEdit).toMatchObject({
      quantity: 200,
      unit: 'g',
      checked: true,
      sources: ['Rice bowl'],
    });
    expect(afterEdit?.changed).toBeUndefined();
    expect((await mealPrep.shoppingRecipes())[0]).toMatchObject({
      name: 'Rice bowl',
      ingredients: [expect.objectContaining({ name: 'Rice', grams: 200 })],
    });
  });

  it('clears only the ticked items', async () => {
    const { meal } = await makeRecipe('Rice and chicken', [
      { name: 'Rice', grams: 100 },
      { name: 'Chicken', grams: 200 },
    ]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    await mealPrep.saveShoppingItem({ name: 'Soap', quantity: 1, unit: 'pcs' });
    const list = await mealPrep.shoppingList();
    const rice = list.find((item) => item.name === 'Rice')!;
    const soap = list.find((item) => item.name === 'Soap')!;
    await mealPrep.saveShoppingItem({ ...rice, checked: true });
    await mealPrep.saveShoppingItem({ ...soap, checked: true });
    expect((await mealPrep.shoppingList()).filter((item) => item.checked)).toHaveLength(2);

    await mealPrep.clearCheckedShoppingItems();
    const remaining = await mealPrep.shoppingList();
    expect(remaining).toHaveLength(1);
    expect(remaining[0]).toMatchObject({ name: 'Chicken', checked: false });
  });

  it('clears all items and restores them with undo', async () => {
    const { meal } = await makeRecipe('Rice and chicken', [
      { name: 'Rice', grams: 100 },
      { name: 'Chicken', grams: 200 },
    ]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    await mealPrep.saveShoppingItem({ name: 'Milk', quantity: 1, unit: 'l', category: 'dairy' });
    const rice = (await mealPrep.shoppingList()).find((item) => item.name === 'Rice')!;
    await mealPrep.saveShoppingItem({ ...rice, quantity: 250, checked: true });
    const before = await mealPrep.shoppingList();
    expect(before).toHaveLength(3);

    const token = await mealPrep.clearShoppingList();
    expect(await mealPrep.shoppingList()).toEqual([]);
    expect(await mealPrep.shoppingRecipes()).toEqual([]);

    await mealPrep.restoreClearedShoppingList(token);
    const restored = await mealPrep.shoppingList();
    expect(restored).toHaveLength(3);
    expect(restored.find((item) => item.name === 'Rice')).toMatchObject({
      quantity: 250,
      checked: true,
      category: 'pantry',
    });
    expect(restored.find((item) => item.name === 'Chicken')).toMatchObject({
      quantity: 200,
      checked: false,
      category: 'meat_fish',
    });
    expect(restored.find((item) => item.name === 'Milk')).toMatchObject({
      quantity: 1,
      unit: 'l',
      manual: true,
      category: 'dairy',
    });
    expect(await mealPrep.shoppingRecipes()).toHaveLength(1);
  });

  it('clears cook-plan ingredients and restores them with undo', async () => {
    const { meal } = await makeRecipe('Cooked rice', [{ name: 'Rice', grams: 200 }]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    const [item] = await mealPrep.shoppingList();
    await mealPrep.saveShoppingItem({ ...item, checked: true });
    const token = await mealPrep.clearShoppingList();
    expect(await mealPrep.shoppingList()).toEqual([]);
    await mealPrep.restoreClearedShoppingList(token);
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Rice',
      quantity: 200,
      checked: true,
    });
  });

  it('clears an untouched cook-plan ingredient and restores it without a saved tick', async () => {
    const { meal } = await makeRecipe('Plain cooked oats', [{ name: 'Oats', grams: 150 }]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    const token = await mealPrep.clearShoppingList();
    expect(await mealPrep.shoppingList()).toEqual([]);
    await mealPrep.restoreClearedShoppingList(token);
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Oats',
      quantity: 150,
      checked: false,
    });
  });

  it('adds a recipe fresh after clearing all and keeps only its remembered category', async () => {
    const { meal } = await makeRecipe('Fresh rice', [{ name: 'Rice', grams: 100 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    const [item] = await mealPrep.shoppingList();
    await mealPrep.saveShoppingItem({ ...item, category: 'pantry', checked: true });
    await mealPrep.clearShoppingList();
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      name: 'Rice',
      quantity: 100,
      checked: false,
      category: 'pantry',
    });
  });

  it('replaces a planned cook when the recipe is added by hand and asks to add up instead', async () => {
    const { meal } = await makeRecipe('Curry plan A', [{ name: 'Chicken plan A', grams: 300 }]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    expect(await mealPrep.hasRecipeInShoppingList(meal.id)).toBe(true);
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan A')?.quantity
    ).toBe(300);

    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id, multiplier: 1, mode: 'replace' });
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan A')?.quantity
    ).toBe(300);

    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id, multiplier: 1, mode: 'add' });
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan A')?.quantity
    ).toBe(600);

    await mealPrep.removeRecipeFromShoppingList(meal.id);
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan A')?.quantity
    ).toBe(300);
  });

  it('counts a planned cook and a hand-added recipe as two intentions only when added up', async () => {
    const { meal } = await makeRecipe('Curry plan B', [{ name: 'Chicken plan B', grams: 300 }]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });

    const added = await mealPrep.addRecipeToShoppingList({
      recipeId: meal.id,
      multiplier: 1,
      mode: 'add',
    });
    expect(added.separate).toBe(true);
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan B')?.quantity
    ).toBe(600);

    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id, multiplier: 1, mode: 'add' });
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan B')?.quantity
    ).toBe(900);
  });

  it('replaces a hand-added recipe when a cook plan for the same recipe is created', async () => {
    const { meal } = await makeRecipe('Curry plan C', [{ name: 'Chicken plan C', grams: 250 }]);
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    expect(await mealPrep.hasRecipeInShoppingList(meal.id)).toBe(true);
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan C')?.quantity
    ).toBe(250);

    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    expect(
      (await mealPrep.shoppingRecipes()).filter((entry) => entry.recipeId === meal.id)
    ).toEqual([]);
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan C')?.quantity
    ).toBe(250);

    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: '2026-12-21',
      multiplier: 1,
      expectedServings: 4,
    });
    expect(
      (await mealPrep.shoppingList()).find((item) => item.name === 'Chicken plan C')?.quantity
    ).toBe(500);
  });

  it('clears and restores a planned cook whose recipe was replaced in the shopping list', async () => {
    const { meal, foods } = await makeRecipe('Plan D', [
      { name: 'Rice plan D', grams: 200 },
      { name: 'Chicken plan D', grams: 200 },
    ]);
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    await MealService.saveMeal(
      meal.id,
      {
        name: 'Plan D',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 4,
      },
      [{ kind: 'food', foodId: foods[0].id, amount: 150 }]
    );
    await mealPrep.addRecipeToShoppingList({ recipeId: meal.id, mode: 'replace' });
    expect(await mealPrep.shoppingList()).toEqual([
      expect.objectContaining({ name: 'Rice plan D', quantity: 150 }),
    ]);

    const token = await mealPrep.clearShoppingList();
    expect(await mealPrep.shoppingList()).toEqual([]);

    await mealPrep.restoreClearedShoppingList(token);
    expect(await mealPrep.shoppingList()).toEqual([
      expect.objectContaining({ name: 'Rice plan D', quantity: 150 }),
    ]);
  });
});
