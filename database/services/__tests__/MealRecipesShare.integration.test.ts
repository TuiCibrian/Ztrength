jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/file', () => ({ createThumbnail: jest.fn() }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import MealSubrecipe from '@/database/models/MealSubrecipe';
import { MealService, type SaveMealFields } from '@/database/services/MealService';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { buildMealShareEnvelope } from '@/database/share/buildMealShare';
import { MAX_RECIPE_DEPTH } from '@/utils/recipeGraph';
import { MusclogShareError, parseShareEnvelope } from '@/utils/share/shareEnvelope';
import { planShareImport } from '@/utils/share/shareImportPlan';
import {
  compactShareEnvelope,
  encodeShareLinkPayload,
  readShareLinkPayload,
} from '@/utils/share/shareLink';
import {
  MEAL_SHARE_BASE_VERSION,
  MEAL_SHARE_NESTED_VERSION,
  MEAL_SHARE_SPEC,
  MEAL_SHARE_STEPS_VERSION,
} from '@/utils/share/shareKinds';
import { resolveMeals } from '@/database/services/mealResolution';

async function totalsOf(meal: Meal) {
  return (await resolveMeals([meal.id])).get(meal.id)!.totalNutrients;
}

const live = Q.where('deleted_at', Q.eq(null));

const fields = (name: string): SaveMealFields => ({
  name,
  description: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 1,
});

const food = (name: string, calories: number) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = calories;
      record.protein = 0;
      record.carbs = 0;
      record.fat = 0;
      record.fiber = 0;
    })
  );

describe('sharing recipes with nested recipes and volume amounts', () => {
  it('includes ingredients at the maximum permitted nesting depth in the text tree', async () => {
    const rice = await food('Deep rice', 130);
    let meal = await MealService.saveMeal(null, fields('Deepest recipe'), [
      { kind: 'food', foodId: rice.id, amount: 100 },
    ]);
    for (let depth = 0; depth < MAX_RECIPE_DEPTH; depth += 1) {
      meal = await MealService.saveMeal(null, fields(`Parent ${depth}`), [
        { kind: 'subrecipe', subrecipeMealId: meal.id, amountGrams: 100 },
      ]);
    }

    let tree = (await resolveMeals([meal.id])).get(meal.id)!.textLines;
    for (let depth = 0; depth < MAX_RECIPE_DEPTH; depth += 1) {
      expect(tree).toHaveLength(1);
      expect(tree[0].kind).toBe('subrecipe');
      if (tree[0].kind !== 'subrecipe') throw new Error('Expected a subrecipe');
      tree = tree[0].children;
    }
    expect(tree).toEqual([
      expect.objectContaining({ kind: 'food', name: 'Deep rice', grams: 100 }),
    ]);
  });

  it('writes the base version for a recipe with no nested recipe', async () => {
    const rice = await food('Rice share', 130);
    const meal = await MealService.saveMeal(null, fields('Plain share'), [
      { kind: 'food', foodId: rice.id, amount: 200 },
    ]);

    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });

    expect(envelope.kindVersion).toBe(MEAL_SHARE_BASE_VERSION);
    expect(envelope.records).not.toHaveProperty('meal_subrecipes');
  });

  it('carries the nested recipe, the density and the entered unit to a new copy', async () => {
    const oil = await food('Oil share', 900);
    await database.write(() =>
      oil.update((record) => {
        record.gramsPerMl = 0.91;
      })
    );
    const sauce = await MealService.saveMeal(null, fields('Sauce share'), [
      { kind: 'food', foodId: oil.id, amount: 14, enteredUnit: 'tbsp', enteredAmount: 1 },
    ]);
    const chili = await MealService.saveMeal(null, fields('Chili share'), [
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 7 },
    ]);
    const expected = await totalsOf(chili);

    const { envelope } = await buildMealShareEnvelope(chili.id, { includeImage: false });
    const parsed = parseShareEnvelope(JSON.stringify(envelope));

    expect(parsed.kindVersion).toBe(MEAL_SHARE_NESTED_VERSION);
    expect(parsed.records.meals.map((row) => row.id).sort()).toEqual([chili.id, sauce.id].sort());
    expect(parsed.records.meal_subrecipes).toHaveLength(1);
    expect(parsed.records.foods[0].grams_per_ml).toBe(0.91);
    expect(parsed.summary.ingredients[0]).toMatchObject({ amount: 7, name: 'Sauce share' });

    const mealsBefore = await database.get<Meal>('meals').query(live).fetchCount();
    const result = await importShareEnvelope({ envelope: parsed });
    const mealsAfter = await database.get<Meal>('meals').query(live).fetchCount();

    expect(mealsAfter - mealsBefore).toBe(2);
    expect(result.rootId).toBeDefined();
    const copy = await database.get<Meal>('meals').find(result.rootId as string);
    const [link] = await database
      .get<MealSubrecipe>('meal_subrecipes')
      .query(Q.where('meal_id', copy.id), live)
      .fetch();
    expect(link.subrecipeMealId).not.toBe(sauce.id);
    expect(link.amountG).toBe(7);
    const copiedNutrients = await totalsOf(copy);
    expect(copiedNutrients.calories).toBeCloseTo(expected.calories, 3);
    const [copiedRow] = await (
      await database.get<Meal>('meals').find(link.subrecipeMealId)
    ).mealFoods.fetch();
    expect(copiedRow.enteredUnit).toBe('tbsp');
    expect(copiedRow.enteredAmount).toBe(1);
  });

  it('shares steps, time and difficulty at version 3 and copies them', async () => {
    const rice = await food('Rice steps', 130);
    const meal = await MealService.saveMeal(
      null,
      {
        ...fields('Steps recipe'),
        totalMinutes: 35,
        difficulty: 'easy',
        steps: [{ text: 'Cook the rice', timerSeconds: 300 }, { text: 'Serve warm' }],
      },
      [{ kind: 'food', foodId: rice.id, amount: 100 }]
    );

    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });

    expect(envelope.kindVersion).toBe(MEAL_SHARE_STEPS_VERSION);
    expect(envelope.records.meal_steps).toHaveLength(2);
    expect(envelope.records.meals[0]).toMatchObject({
      total_minutes: 35,
      difficulty: 'easy',
    });
    expect(envelope.summary).toMatchObject({
      difficulty: 'easy',
      stepCount: 2,
      totalMinutes: 35,
    });

    const parsed = parseShareEnvelope(JSON.stringify(envelope));
    const result = await importShareEnvelope({ envelope: parsed });
    const copy = await database.get<Meal>('meals').find(result.rootId as string);
    expect(copy.totalMinutes).toBe(35);
    expect(copy.difficulty).toBe('easy');
    const copiedSteps = await MealService.getMealSteps(copy.id);
    expect(
      copiedSteps.map(({ stepOrder, text, timerSeconds }) => ({
        stepOrder,
        text,
        timerSeconds: timerSeconds ?? null,
      }))
    ).toEqual([
      { stepOrder: 0, text: 'Cook the rice', timerSeconds: 300 },
      { stepOrder: 1, text: 'Serve warm', timerSeconds: null },
    ]);
    expect(copiedSteps[0].id).not.toBe(meal.id);
  });

  it('keeps the old version when only time and difficulty are set, dropping them on an older phone', async () => {
    const rice = await food('Rice meta', 130);
    const meal = await MealService.saveMeal(
      null,
      {
        ...fields('Meta only'),
        totalMinutes: 30,
        difficulty: 'medium',
      },
      [{ kind: 'food', foodId: rice.id, amount: 100 }]
    );

    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });

    expect(envelope.kindVersion).toBe(MEAL_SHARE_BASE_VERSION);
    expect(envelope.records).not.toHaveProperty('meal_steps');
    expect(envelope.records.meals[0]).toMatchObject({
      total_minutes: 30,
      difficulty: 'medium',
    });

    const oldMealColumns = MEAL_SHARE_SPEC.columns.meals.filter(
      (column) => column !== 'total_minutes' && column !== 'difficulty'
    );
    const oldSpec = {
      ...MEAL_SHARE_SPEC,
      columns: {
        ...MEAL_SHARE_SPEC.columns,
        meals: oldMealColumns,
      },
      foreignKeys: Object.fromEntries(
        Object.entries(MEAL_SHARE_SPEC.foreignKeys).filter(([table]) => table !== 'meal_steps')
      ),
      tables: MEAL_SHARE_SPEC.tables.filter((table) => table !== 'meal_steps'),
    };
    const oldPlan = planShareImport(oldSpec, envelope.records, { nowMs: 1 });
    const oldMealRow = oldPlan.creates.find((entry) => entry.table === 'meals')?.row;
    expect(oldMealRow).toBeDefined();
    expect(oldMealRow).not.toHaveProperty('total_minutes');
    expect(oldMealRow).not.toHaveProperty('difficulty');

    const parsed = parseShareEnvelope(JSON.stringify(envelope));
    const result = await importShareEnvelope({ envelope: parsed });
    const copy = await database.get<Meal>('meals').find(result.rootId as string);
    expect(copy.totalMinutes).toBe(30);
    expect(copy.difficulty).toBe('medium');
    expect(await MealService.getMealSteps(copy.id)).toEqual([]);
  });

  it('imports an older recipe share without steps, time or difficulty', async () => {
    const rice = await food('Rice old share', 130);
    const meal = await MealService.saveMeal(null, fields('Old share'), [
      { kind: 'food', foodId: rice.id, amount: 100 },
    ]);
    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });
    const oldEnvelope = JSON.parse(JSON.stringify(envelope));
    oldEnvelope.kindVersion = MEAL_SHARE_NESTED_VERSION;
    delete oldEnvelope.records.meal_steps;
    oldEnvelope.records.meals = oldEnvelope.records.meals.map((row: Record<string, unknown>) => {
      const cleaned = { ...row };
      delete cleaned.total_minutes;
      delete cleaned.difficulty;
      return cleaned;
    });
    delete oldEnvelope.summary.totalMinutes;
    delete oldEnvelope.summary.difficulty;
    delete oldEnvelope.summary.stepCount;

    const parsed = parseShareEnvelope(JSON.stringify(oldEnvelope));
    const result = await importShareEnvelope({ envelope: parsed });
    const copy = await database.get<Meal>('meals').find(result.rootId as string);
    expect(copy.totalMinutes ?? null).toBeNull();
    expect(copy.difficulty ?? null).toBeNull();
    expect(await MealService.getMealSteps(copy.id)).toEqual([]);
  });

  it('keeps steps and metadata through the link payload', async () => {
    const rice = await food('Rice link', 130);
    const meal = await MealService.saveMeal(
      null,
      {
        ...fields('Link recipe'),
        totalMinutes: 20,
        difficulty: 'hard',
        steps: [{ text: 'Boil', timerSeconds: 120 }],
      },
      [{ kind: 'food', foodId: rice.id, amount: 100 }]
    );
    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });
    const payload = await encodeShareLinkPayload(JSON.stringify(compactShareEnvelope(envelope)));
    const parsed = await readShareLinkPayload(payload);

    expect(parsed.kind).toBe('meal');
    expect(parsed.kindVersion).toBe(MEAL_SHARE_STEPS_VERSION);
    if (parsed.kind !== 'meal') {
      throw new Error('Expected a meal share');
    }

    expect(parsed.records.meal_steps).toHaveLength(1);
    expect(parsed.records.meals[0]).toMatchObject({ total_minutes: 20, difficulty: 'hard' });
    expect(parsed.summary).toMatchObject({ difficulty: 'hard', stepCount: 1, totalMinutes: 20 });
  });

  it('refuses an envelope newer than this build understands', async () => {
    const rice = await food('Rice newer', 130);
    const meal = await MealService.saveMeal(null, fields('Newer share'), [
      { kind: 'food', foodId: rice.id, amount: 100 },
    ]);
    const { envelope } = await buildMealShareEnvelope(meal.id, { includeImage: false });
    const tooNew = JSON.stringify({ ...envelope, kindVersion: MEAL_SHARE_STEPS_VERSION + 1 });

    let code: string | undefined;
    try {
      parseShareEnvelope(tooNew);
    } catch (error) {
      expect(error).toBeInstanceOf(MusclogShareError);
      code = (error as MusclogShareError).code;
    }

    expect(['unsupported-envelope', 'unsupported-kind', 'unsupported-kind-version']).toContain(
      code
    );
  });
});
