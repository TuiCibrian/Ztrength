jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { RESTORE_ORDER } from '@/constants/exportImport';
import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import { migrations } from '@/database/migrations';
import migrationV54 from '@/database/migrations/2027/01/migration-v54';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { schema } from '@/database/schema';
import { validateExportDump } from '@/database/schemaToZod';
import { FastingService } from '@/database/services/FastingService';
import { MealService } from '@/database/services/MealService';
import { mealPrep } from '@/services/mealPrep';

const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);
const NEW_TABLES = ['meal_steps', 'fasts'];
const NEW_MEAL_COLUMNS = ['total_minutes', 'difficulty'];

describe('schema 54 migration', () => {
  it('is the current schema version and adds only optional columns and new tables', () => {
    expect(CURRENT_DATABASE_VERSION).toBe(54);
    expect(schema.version).toBe(54);
    expect(migrations.sortedMigrations.at(-1)?.toVersion).toBe(54);
    expect(migrationV54.toVersion).toBe(54);

    const addedColumns = migrationV54.steps.flatMap((step) =>
      step.type === 'add_columns'
        ? step.columns.map((column) => ({ name: column.name, table: step.table, ...column }))
        : []
    );
    expect(addedColumns.map(({ name }) => name)).toEqual(NEW_MEAL_COLUMNS);
    for (const column of addedColumns) {
      expect(column).toMatchObject({ table: 'meals', isOptional: true });
      expect(schema.tables.meals.columns[column.name]).toMatchObject({
        name: column.name,
        type: column.type,
        isOptional: true,
      });
    }

    const created = migrationV54.steps.filter((step) => step.type === 'create_table');
    expect(created.map((step) => step.schema.name)).toEqual(NEW_TABLES);
    for (const step of created) {
      expect(step.schema).toEqual(schema.tables[step.schema.name]);
      expect(RESTORE_ORDER).toContain(step.schema.name);
    }

    expect(migrationV54.steps.every((step) => step.type !== 'sql')).toBe(true);
  });

  it('upgrades SQLite v53 without rewriting existing meals or shopping rows', () => {
    const { DatabaseSync } = require('node:sqlite');
    const {
      encodeSchema,
      encodeMigrationSteps,
    } = require('@nozbe/watermelondb/adapters/sqlite/encodeSchema');
    const legacyTable = (table: { columns: Record<string, unknown>; columnArray: unknown[] }) => {
      const columns = { ...table.columns };
      for (const name of NEW_MEAL_COLUMNS) {
        delete columns[name];
      }
      return {
        ...table,
        columns,
        columnArray: table.columnArray.filter(
          (column) => !NEW_MEAL_COLUMNS.includes((column as { name: string }).name)
        ),
      };
    };
    const tables = { ...schema.tables };
    for (const table of NEW_TABLES) {
      delete (tables as Record<string, unknown>)[table];
    }
    tables.meals = legacyTable(schema.tables.meals);

    const sqlite = new DatabaseSync(':memory:');
    try {
      sqlite.exec(encodeSchema({ ...schema, version: 53, tables }));
      sqlite.exec(
        `INSERT INTO meals (id, is_ai_generated, name, is_favorite, recipe_servings_count, created_at, updated_at) VALUES ('old-meal', 0, 'Old recipe', 0, 2, 100, 100);`
      );
      const legacyPayload = JSON.stringify({
        id: 'legacy-item',
        name: 'Spinach',
        quantity: 2,
        unit: 'g',
        checked: false,
        manual: true,
        sources: [],
      });
      sqlite
        .prepare(
          `INSERT INTO meal_prep_records (id, kind, payload, created_at, updated_at) VALUES ('old-shop', 'shopping', ?, 100, 100);`
        )
        .run(legacyPayload);

      sqlite.exec(encodeMigrationSteps(migrationV54.steps));

      expect({
        ...sqlite
          .prepare(
            'SELECT name, recipe_servings_count, total_minutes, difficulty FROM meals WHERE id = ?'
          )
          .get('old-meal'),
      }).toEqual({
        name: 'Old recipe',
        recipe_servings_count: 2,
        total_minutes: null,
        difficulty: null,
      });
      expect(
        sqlite.prepare('SELECT payload FROM meal_prep_records WHERE id = ?').get('old-shop').payload
      ).toBe(legacyPayload);
      for (const table of NEW_TABLES) {
        expect(sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count).toBe(0);
      }
    } finally {
      sqlite.close();
    }
  });
});

describe('v12 data backup round trip', () => {
  it('dumps and restores fasts, recipe steps, recipe metadata and shopping payloads', async () => {
    const food = await database.write(() =>
      database.get<Food>('foods').create((record) => {
        record.name = 'Oats';
        record.calories = 380;
        record.protein = 13;
        record.carbs = 67;
        record.fat = 7;
        record.fiber = 10;
      })
    );
    const meal = await MealService.saveMeal(
      null,
      {
        name: 'Porridge',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 2,
        totalMinutes: 15,
        difficulty: 'easy',
        steps: [{ text: 'Boil the oats', timerSeconds: 300 }, { text: 'Serve warm' }],
      },
      [{ kind: 'food', foodId: food.id, amount: 100 }]
    );
    const fast = await FastingService.start({
      planId: '16_8',
      startedAt: NOW - 60_000,
      timezone: '+02:00',
    });
    await FastingService.finish(fast.id, NOW + 60_000);
    const manual = await mealPrep.addRecipeToShoppingList({ recipeId: meal.id });
    await mealPrep.saveShoppingItem({
      name: 'Milk',
      quantity: 1,
      unit: 'l',
      category: 'dairy',
    });

    const dump = await dumpDatabase();
    const parsed = JSON.parse(dump);
    expect(validateExportDump(parsed).success).toBe(true);
    const invalidMeal = structuredClone(parsed);
    invalidMeal.meals[0].difficulty = 'extreme';
    expect(validateExportDump(invalidMeal).success).toBe(false);

    expect(parsed.fasts).toHaveLength(1);
    expect(parsed.fasts[0]).toMatchObject({
      plan_id: '16_8',
      target_minutes: 960,
      started_at: NOW - 60_000,
      ended_at: NOW + 60_000,
      timezone: '+02:00',
    });
    expect(parsed.meals.find((row: any) => row.id === meal.id)).toMatchObject({
      total_minutes: 15,
      difficulty: 'easy',
    });
    expect(parsed.meal_steps).toHaveLength(2);
    expect(parsed.meal_prep_records).toHaveLength(2);
    const shoppingRecipeRow = parsed.meal_prep_records.find(
      (row: any) => JSON.parse(String(row.payload)).recipeId === meal.id
    );
    expect(shoppingRecipeRow).toBeDefined();
    expect(JSON.parse(String(shoppingRecipeRow.payload)).id).toBeUndefined();
    await expect(mealPrep.shoppingRecipes()).resolves.toEqual([
      expect.objectContaining({
        id: expect.any(String),
        recipeId: meal.id,
        name: 'Porridge',
      }),
    ]);
    expect(manual.recipeId).toBe(meal.id);

    await restoreDatabase(dump);

    const restoredMeal = await database.get<Meal>('meals').find(meal.id);
    expect(restoredMeal).toMatchObject({ totalMinutes: 15, difficulty: 'easy' });
    const steps = await MealService.getMealSteps(meal.id);
    expect(
      steps.map(({ stepOrder, text, timerSeconds }) => ({
        stepOrder,
        text,
        timerSeconds: timerSeconds ?? null,
      }))
    ).toEqual([
      { stepOrder: 0, text: 'Boil the oats', timerSeconds: 300 },
      { stepOrder: 1, text: 'Serve warm', timerSeconds: null },
    ]);
    const active = await FastingService.getActive();
    expect(active).toBeNull();
    const history = await FastingService.listHistory();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ planId: '16_8', targetMinutes: 960, endedAt: NOW + 60_000 });
    const list = await mealPrep.shoppingList();
    expect(list.find((item) => item.name === 'Milk')).toMatchObject({
      category: 'dairy',
      quantity: 1,
      unit: 'l',
    });
    expect(list.find((item) => item.name === 'Oats')).toMatchObject({
      quantity: 100,
      sources: ['Porridge'],
    });
  });

  it('restores an older backup and reads old recipe and shopping rows', async () => {
    const oldPayload = {
      id: 'legacy-item',
      name: 'Spinach',
      quantity: 2,
      unit: 'handfuls',
      checked: true,
      manual: true,
      sources: [],
    };
    const oldDump = JSON.stringify({
      _exportVersion: 53,
      meals: [
        {
          id: 'old-meal',
          is_ai_generated: false,
          name: 'Old recipe',
          is_favorite: false,
          recipe_servings_count: 2,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      meal_prep_records: [
        {
          id: 'old-shop',
          kind: 'shopping',
          payload: JSON.stringify(oldPayload),
          created_at: NOW,
          updated_at: NOW,
          _decrypted: true,
        },
      ],
    });

    expect(validateExportDump(JSON.parse(oldDump)).success).toBe(true);
    await restoreDatabase(oldDump);

    const meal = await database.get<Meal>('meals').find('old-meal');
    expect(meal.name).toBe('Old recipe');
    expect(meal.totalMinutes ?? null).toBeNull();
    expect(meal.difficulty ?? null).toBeNull();
    expect(await MealService.getMealSteps('old-meal')).toEqual([]);
    expect(await database.get('meal_steps').query().fetch()).toHaveLength(0);
    expect(await database.get('fasts').query().fetch()).toHaveLength(0);

    expect(await mealPrep.shoppingList()).toEqual([
      expect.objectContaining({
        id: 'legacy-item',
        name: 'Spinach',
        quantity: 2,
        unit: 'handfuls',
        checked: true,
        manual: true,
      }),
    ]);
    expect((await mealPrep.shoppingList())[0].category).toBe('produce');
  });
});
