jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import { migrations } from '@/database/migrations';
import migrationV53 from '@/database/migrations/2026/12/migration-v53';
import HealthActivityDecision from '@/database/models/HealthActivityDecision';
import WaterContainer from '@/database/models/WaterContainer';
import WaterLog from '@/database/models/WaterLog';
import WorkoutLog from '@/database/models/WorkoutLog';
import { schema } from '@/database/schema';
import { validateExportDump } from '@/database/schemaToZod';
import { CustomActivityService } from '@/database/services/CustomActivityService';
import { HealthActivityDecisionService } from '@/database/services/HealthActivityDecisionService';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { WaterService } from '@/database/services/WaterService';
import { getTimezoneAt } from '@/utils/timezone';
import { BUILT_IN_CONTAINER_IDS } from '@/utils/water/rules';

const NOW = 1_800_000_000_000;
const DAY = new Date(2026, 5, 10, 10, 0, 0);
const NEW_TABLES = [
  'water_containers',
  'water_logs',
  'custom_activities',
  'health_activity_decisions',
];

describe('schema 53 migration', () => {
  it('is the current schema version and adds only optional columns and new tables', () => {
    expect(CURRENT_DATABASE_VERSION).toBe(55);
    expect(schema.version).toBe(55);
    expect(migrations.sortedMigrations.at(-1)?.toVersion).toBe(55);
    expect(migrationV53.toVersion).toBe(53);

    const addedColumns = migrationV53.steps.flatMap((step) =>
      step.type === 'add_columns'
        ? step.columns.map((column) => ({
            name: column.name,
            table: step.table,
            ...column,
          }))
        : []
    );
    expect(addedColumns.map(({ name }) => name)).toEqual([
      'effort',
      'calories_source',
      'calories_estimate_weight_kg',
    ]);
    expect(addedColumns[0]).toMatchObject({
      table: 'workout_logs',
      type: 'string',
      isOptional: true,
    });
    expect(addedColumns[1]).toMatchObject({
      table: 'workout_logs',
      type: 'string',
      isOptional: true,
    });
    expect(addedColumns[2]).toMatchObject({
      table: 'workout_logs',
      type: 'number',
      isOptional: true,
    });
    expect(schema.tables.workout_logs.columns.effort).toMatchObject({
      name: 'effort',
      type: 'string',
      isOptional: true,
    });
    expect(schema.tables.workout_logs.columns.calories_source).toMatchObject({
      name: 'calories_source',
      type: 'string',
      isOptional: true,
    });
    expect(schema.tables.workout_logs.columns.calories_estimate_weight_kg).toMatchObject({
      name: 'calories_estimate_weight_kg',
      type: 'number',
      isOptional: true,
    });

    const created = migrationV53.steps.filter((step) => step.type === 'create_table');
    expect(created.map((step) => step.schema.name)).toEqual(NEW_TABLES);
    for (const step of created) {
      expect(step.schema).toEqual(schema.tables[step.schema.name]);
    }
  });

  it('upgrades SQLite v52 without rewriting existing rows', () => {
    const { DatabaseSync } = require('node:sqlite');
    const {
      encodeSchema,
      encodeMigrationSteps,
    } = require('@nozbe/watermelondb/adapters/sqlite/encodeSchema');
    const addedWorkoutLogColumns = ['effort', 'calories_source', 'calories_estimate_weight_kg'];
    const legacyTable = (table: { columns: Record<string, unknown>; columnArray: unknown[] }) => {
      const columns = { ...table.columns };
      for (const name of addedWorkoutLogColumns) {
        delete columns[name];
      }
      return {
        ...table,
        columns,
        columnArray: table.columnArray.filter(
          (column) => !addedWorkoutLogColumns.includes((column as { name: string }).name)
        ),
      };
    };
    const tables = { ...schema.tables };
    for (const table of NEW_TABLES) {
      delete (tables as Record<string, unknown>)[table];
    }
    tables.workout_logs = legacyTable(schema.tables.workout_logs);

    const sqlite = new DatabaseSync(':memory:');
    try {
      sqlite.exec(encodeSchema({ ...schema, version: 52, tables }));
      sqlite.exec(
        `INSERT INTO workout_logs (id, template_id, workout_name, started_at, exhaustion_level, workout_score, created_at, updated_at, total_volume) VALUES ('old-log', 't', 'Old session', 100, 4, 5, 100, 100, 1234.5);`
      );

      sqlite.exec(encodeMigrationSteps(migrationV53.steps));

      expect({
        ...sqlite
          .prepare(
            'SELECT workout_name, total_volume, effort, calories_source, calories_estimate_weight_kg FROM workout_logs WHERE id = ?'
          )
          .get('old-log'),
      }).toEqual({
        workout_name: 'Old session',
        total_volume: 1234.5,
        effort: null,
        calories_source: null,
        calories_estimate_weight_kg: null,
      });
      for (const table of NEW_TABLES) {
        expect(sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count).toBe(0);
      }
    } finally {
      sqlite.close();
    }
  });
});

describe('water and activity backup round trip', () => {
  it('dumps and restores the new tables and workout effort', async () => {
    await WaterContainerService.update(BUILT_IN_CONTAINER_IDS.glass, {
      name: 'Mine',
      drawing: 'bottle',
      amountMl: 300,
    });
    const customContainer = await WaterContainerService.create({
      name: 'Jug',
      drawing: 'flask',
      amountMl: 1100,
    });
    const log = await WaterService.addFromContainer(BUILT_IN_CONTAINER_IDS.glass, {
      loggedAt: DAY.getTime(),
      timezone: getTimezoneAt(DAY.getTime()),
    });
    await WaterService.add({
      amountMl: 500,
      loggedAt: DAY.getTime() + 60_000,
      timezone: getTimezoneAt(DAY.getTime()),
      containerName: 'Other',
      containerDrawing: 'glass',
    });
    const activity = await CustomActivityService.create({
      name: 'Padel',
      drawing: 'padel',
      intensity: 'normal',
    });
    await HealthActivityDecisionService.record({
      sourceRecordId: 'source-1',
      decision: 'added',
      workoutId: 'workout-1',
    });
    await database.write(() =>
      database.get<WorkoutLog>('workout_logs').create((record) => {
        record._raw.id = 'workout-1';
        record.templateId = '';
        record.workoutName = 'Padel';
        record.type = 'cardio';
        record.activity = 'padel';
        record.effort = 'hard';
        record.caloriesSource = 'app_estimate';
        record.caloriesEstimateWeightKg = 80;
        record.startedAt = NOW;
        record.completedAt = NOW + 3_600_000;
        record.exhaustionLevel = 0;
        record.workoutScore = 0;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      })
    );

    const dump = await dumpDatabase();
    const parsed = JSON.parse(dump);
    expect(validateExportDump(parsed).success).toBe(true);
    const invalidProvenance = structuredClone(parsed);
    invalidProvenance.workout_logs[0].calories_source = 'guess';
    expect(validateExportDump(invalidProvenance).success).toBe(false);
    expect(parsed.water_containers).toHaveLength(2);
    expect(
      parsed.water_containers.find((row: any) => row.id === BUILT_IN_CONTAINER_IDS.glass)
    ).toMatchObject({
      name: 'Mine',
      drawing: 'bottle',
      amount_ml: 300,
    });
    expect(parsed.water_logs).toHaveLength(2);
    expect(parsed.water_logs.find((row: any) => row.id === log.id)).toMatchObject({
      amount_ml: 300,
      container_name: 'Mine',
      container_drawing: 'bottle',
    });
    expect(parsed.custom_activities).toHaveLength(1);
    expect(parsed.custom_activities[0]).toMatchObject({
      id: activity.id,
      name: 'Padel',
      drawing: 'padel',
      intensity: 'normal',
    });
    expect(parsed.health_activity_decisions).toHaveLength(1);
    expect(parsed.health_activity_decisions[0]).toMatchObject({
      source_record_id: 'source-1',
      decision: 'added',
      workout_id: 'workout-1',
    });
    expect(parsed.workout_logs[0]).toMatchObject({
      effort: 'hard',
      calories_source: 'app_estimate',
      calories_estimate_weight_kg: 80,
    });

    await restoreDatabase(dump);

    const containers = await WaterContainerService.list();
    expect(containers.find(({ id }) => id === BUILT_IN_CONTAINER_IDS.glass)).toMatchObject({
      name: 'Mine',
      drawing: 'bottle',
      amountMl: 300,
    });
    expect(containers.find(({ id }) => id === customContainer.id)).toMatchObject({
      name: 'Jug',
      drawing: 'flask',
      amountMl: 1100,
    });
    expect(await WaterService.getLogsForDay(DAY)).toHaveLength(2);
    expect((await database.get<WaterLog>('water_logs').find(log.id)).containerName).toBe('Mine');
    expect((await CustomActivityService.list()).map(({ name }) => name)).toEqual(['Padel']);
    expect(await HealthActivityDecisionService.findLive('source-1')).toMatchObject({
      decision: 'added',
      workoutId: 'workout-1',
    });
    expect(await database.get<WorkoutLog>('workout_logs').find('workout-1')).toMatchObject({
      effort: 'hard',
      caloriesSource: 'app_estimate',
      caloriesEstimateWeightKg: 80,
    });
  });

  it('restores a backup without the new tables and falls back to the built-in containers', async () => {
    const oldDump = JSON.stringify({
      _exportVersion: 52,
      exercises: [
        {
          id: 'old-exercise',
          name: 'Old Bench',
          description: '',
          muscle_group: 'chest',
          equipment_type: 'barbell',
          mechanic_type: 'compound',
          source: 'user',
          load_multiplier: 1,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      workout_logs: [
        {
          id: 'old-log',
          template_id: '',
          workout_name: 'Old Session',
          started_at: NOW,
          completed_at: NOW + 1_800_000,
          total_volume: 1234.5,
          exhaustion_level: 5,
          workout_score: 5,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
    });

    expect(validateExportDump(JSON.parse(oldDump)).success).toBe(true);
    await restoreDatabase(oldDump);

    const restoredLegacy = await database.get<WorkoutLog>('workout_logs').find('old-log');
    expect(restoredLegacy.totalVolume).toBe(1234.5);
    expect(restoredLegacy.caloriesSource ?? null).toBeNull();
    expect(restoredLegacy.caloriesEstimateWeightKg ?? null).toBeNull();
    expect(await database.get<WaterContainer>('water_containers').query().fetch()).toHaveLength(0);
    expect((await WaterContainerService.list()).map(({ amountMl }) => amountMl)).toEqual([
      250, 500, 750,
    ]);
    expect(await database.get<WaterLog>('water_logs').query().fetch()).toHaveLength(0);
    expect(
      await database.get<HealthActivityDecision>('health_activity_decisions').query().fetch()
    ).toHaveLength(0);
    expect(await CustomActivityService.list()).toHaveLength(0);
  });
});
