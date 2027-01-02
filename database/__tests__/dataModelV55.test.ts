jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn(async () => {}) }));
jest.mock('@/database/preMigrationBackup', () => ({
  createPreRestoreBackup: jest.fn(async () => {}),
}));
jest.mock('@/database/dbReady', () => ({ waitForBootMigrations: jest.fn(async () => {}) }));
jest.mock('@/database/dbDurability', () => ({
  updateNutritionLogCountBaseline: jest.fn(async () => {}),
}));
jest.mock('@/database/services/AppExerciseCatalogueService', () => ({
  AppExerciseCatalogueService: { sync: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { backfillExerciseSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { backfillPortionSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/MuscleService', () => ({
  MuscleService: {
    backfillExerciseMuscles: jest.fn(async () => {}),
    seedMuscles: jest.fn(async () => new Map()),
  },
}));
jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn(async () => null) },
}));
jest.mock('@/utils/musclogGatewayAvailability', () => ({
  isMusclogGatewayAvailable: () => true,
}));
jest.mock('@/database/adapter', () => {
  const Loki = jest.requireActual('@nozbe/watermelondb/adapters/lokijs').default;

  return {
    __esModule: true,
    default: new Loki({
      schema: jest.requireActual('@/database/schema').schema,
      migrations: jest.requireActual('@/database/migrations').migrations,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      extraLokiOptions: { autosave: false },
      _testLokiAdapter: new (require('lokijs').LokiMemoryAdapter)(),
    }),
  };
});

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { RESTORE_ORDER } from '@/constants/exportImport';
import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import { migrations } from '@/database/migrations';
import migrationV55 from '@/database/migrations/2027/01/migration-v55';
import ExerciseUserSettings from '@/database/models/ExerciseUserSettings';
import HealthReading from '@/database/models/HealthReading';
import RestDay from '@/database/models/RestDay';
import RoutineFolder from '@/database/models/RoutineFolder';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import { schema } from '@/database/schema';
import { validateExportDump } from '@/database/schemaToZod';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import { RestDayService } from '@/database/services/RestDayService';
import { RoutineFolderService } from '@/database/services/RoutineFolderService';
import { SettingsService } from '@/database/services/SettingsService';
import { clearAllAppData } from '@/utils/clearAppData';
import { getTimezoneAt } from '@/utils/timezone';
import { localDayStartMs } from '@/utils/calendarDate';

const NOW = new Date(2026, 11, 31, 12, 0, 0).getTime();
const DAY = new Date(2026, 11, 18, 10, 0, 0);
const NEXT_DAY = new Date(2026, 11, 19, 10, 0, 0);
const NEW_TABLES = ['routine_folders', 'rest_days', 'health_readings'];
const NEW_WORKOUT_TEMPLATE_COLUMNS = ['folder_id', 'folder_order'];

async function resetDatabase() {
  await database.write(() => database.unsafeResetDatabase());
}

function legacyTableWithColumnsRemoved(
  table: { columns: Record<string, unknown>; columnArray: unknown[] },
  removed: string[]
) {
  const columns = { ...table.columns };
  for (const name of removed) {
    delete columns[name];
  }

  return {
    ...table,
    columns,
    columnArray: table.columnArray.filter(
      (column) => !removed.includes((column as { name: string }).name)
    ),
  };
}

describe('schema 55 migration', () => {
  it('is the current schema version and adds only optional columns and new tables', () => {
    expect(CURRENT_DATABASE_VERSION).toBe(55);
    expect(schema.version).toBe(55);
    expect(migrations.sortedMigrations.at(-1)?.toVersion).toBe(55);
    expect(migrationV55.toVersion).toBe(55);

    const addedColumns = migrationV55.steps.flatMap((step) =>
      step.type === 'add_columns'
        ? step.columns.map((column) => ({ table: step.table, ...column }))
        : []
    );
    expect(addedColumns.map(({ table, name }) => `${table}.${name}`).sort()).toEqual([
      'exercise_user_settings.count_both',
      'workout_templates.folder_id',
      'workout_templates.folder_order',
    ]);
    for (const column of addedColumns) {
      expect(column).toMatchObject({ isOptional: true });
      expect(schema.tables[column.table].columns[column.name]).toMatchObject({
        name: column.name,
        type: column.type,
        isOptional: true,
      });
    }

    expect(schema.tables.exercise_user_settings.columns.count_both).toMatchObject({
      name: 'count_both',
      type: 'boolean',
      isOptional: true,
    });
    expect(schema.tables.workout_templates.columns.folder_id).toMatchObject({
      name: 'folder_id',
      type: 'string',
      isOptional: true,
      isIndexed: true,
    });
    expect(schema.tables.workout_templates.columns.folder_order).toMatchObject({
      name: 'folder_order',
      type: 'number',
      isOptional: true,
    });

    const created = migrationV55.steps.filter((step) => step.type === 'create_table');
    expect(created.map((step) => step.schema.name)).toEqual(NEW_TABLES);
    for (const step of created) {
      expect(step.schema).toEqual(schema.tables[step.schema.name]);
      expect(RESTORE_ORDER).toContain(step.schema.name);
    }

    expect(RESTORE_ORDER.indexOf('routine_folders')).toBeLessThan(
      RESTORE_ORDER.indexOf('workout_templates')
    );
    expect(migrationV55.steps.every((step) => step.type !== 'sql')).toBe(true);
  });

  it('upgrades SQLite v54 without rewriting existing rows', () => {
    const { DatabaseSync } = require('node:sqlite');
    const {
      encodeSchema,
      encodeMigrationSteps,
    } = require('@nozbe/watermelondb/adapters/sqlite/encodeSchema');
    const tables = { ...schema.tables };
    for (const table of NEW_TABLES) {
      delete (tables as Record<string, unknown>)[table];
    }

    tables.workout_templates = legacyTableWithColumnsRemoved(
      schema.tables.workout_templates,
      NEW_WORKOUT_TEMPLATE_COLUMNS
    );
    tables.exercise_user_settings = legacyTableWithColumnsRemoved(
      schema.tables.exercise_user_settings,
      ['count_both']
    );

    const sqlite = new DatabaseSync(':memory:');
    try {
      sqlite.exec(encodeSchema({ ...schema, version: 54, tables }));
      sqlite.exec(
        `INSERT INTO workout_templates (id, name, is_archived, created_at, updated_at) VALUES ('old-template', 'Old routine', 0, 100, 100);`
      );
      sqlite.exec(
        `INSERT INTO exercise_user_settings (id, exercise_id, weight_unit, created_at, updated_at) VALUES ('old-settings', 'bench', 'kg', 100, 100);`
      );

      sqlite.exec(encodeMigrationSteps(migrationV55.steps));

      expect({
        ...sqlite
          .prepare('SELECT name, folder_id, folder_order FROM workout_templates WHERE id = ?')
          .get('old-template'),
      }).toEqual({ name: 'Old routine', folder_id: null, folder_order: null });
      expect({
        ...sqlite
          .prepare(
            'SELECT exercise_id, weight_unit, count_both FROM exercise_user_settings WHERE id = ?'
          )
          .get('old-settings'),
      }).toEqual({ exercise_id: 'bench', weight_unit: 'kg', count_both: null });
      for (const table of NEW_TABLES) {
        expect(sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count).toBe(0);
      }
    } finally {
      sqlite.close();
    }
  });
});

describe('v13 data backup round trip', () => {
  beforeEach(resetDatabase);

  afterAll(() => {
    const adapter = database.adapter.underlyingAdapter as unknown as {
      _dispatcher: { _worker: { _bridge: { driver: { loki: { close: () => void } } } } };
    };
    adapter._dispatcher._worker._bridge.driver.loki.close();
  });

  it('dumps and restores folders, rest days, encrypted health readings and count_both', async () => {
    const folder = await RoutineFolderService.create({ name: 'Winter volume', orderIndex: 0 });
    const template = await database.write(() =>
      database.get<WorkoutTemplate>('workout_templates').create((record) => {
        record.name = 'Push A';
        record.isArchived = false;
        record.folderId = folder.id;
        record.folderOrder = 2;
        record.createdAt = NOW;
        record.updatedAt = NOW;
      })
    );
    const rest = await RestDayService.markRestDay(DAY);
    const bp = await HealthReadingService.save({
      kind: 'blood_pressure',
      measuredAt: NOW,
      source: 'manual',
      systolic: 121,
      diastolic: 78,
      context: 'Morning',
      note: 'After coffee',
    });
    const glucose = await HealthReadingService.save({
      kind: 'glucose',
      measuredAt: NOW + 60_000,
      source: 'health',
      sourceRecordId: 'health-glucose-1',
      value: 94,
      context: 'Fasting',
    });
    const pulse = await HealthReadingService.save({
      kind: 'resting_pulse',
      measuredAt: NOW + 120_000,
      source: 'health',
      sourceRecordId: 'health-pulse-1',
      value: 58,
    });
    await ExerciseUserSettingsService.update('bench-press', {
      countBoth: true,
      note: 'Dumbbells',
    });

    const storedBp = await database.get<HealthReading>('health_readings').find(bp.id);
    expect(storedBp.systolicRaw).toEqual(expect.any(String));
    expect(storedBp.systolicRaw).not.toBe('121');
    expect(storedBp.contextRaw).not.toBe('Morning');
    expect(storedBp.noteRaw).not.toBe('After coffee');
    await expect(storedBp.getDecrypted()).resolves.toMatchObject({
      systolic: 121,
      diastolic: 78,
      context: 'Morning',
      note: 'After coffee',
    });

    const dump = await dumpDatabase();
    const parsed = JSON.parse(dump);
    expect(validateExportDump(parsed).success).toBe(true);
    const invalidKind = structuredClone(parsed);
    invalidKind.health_readings[0].kind = 'temperature';
    expect(validateExportDump(invalidKind).success).toBe(false);

    expect(parsed.routine_folders).toHaveLength(1);
    expect(parsed.routine_folders[0]).toMatchObject({ id: folder.id, name: 'Winter volume' });
    expect(parsed.workout_templates.find((row: any) => row.id === template.id)).toMatchObject({
      folder_id: folder.id,
      folder_order: 2,
    });
    expect(parsed.rest_days).toHaveLength(1);
    expect(parsed.rest_days[0]).toMatchObject({
      id: rest.id,
      date: localDayStartMs(DAY),
      timezone: getTimezoneAt(localDayStartMs(DAY)),
    });
    expect(parsed.health_readings.find((row: any) => row.id === bp.id)).toMatchObject({
      kind: 'blood_pressure',
      systolic: 121,
      diastolic: 78,
      context: 'Morning',
      note: 'After coffee',
      _decrypted: true,
    });
    expect(parsed.health_readings.find((row: any) => row.id === glucose.id)).toMatchObject({
      kind: 'glucose',
      value: 94,
      source_record_id: 'health-glucose-1',
      _decrypted: true,
    });
    expect(parsed.health_readings.find((row: any) => row.id === pulse.id)).toMatchObject({
      kind: 'resting_pulse',
      value: 58,
      _decrypted: true,
    });
    expect(
      parsed.exercise_user_settings.find((row: any) => row.exercise_id === 'bench-press')
    ).toMatchObject({ count_both: true, note: 'Dumbbells' });

    await restoreDatabase(dump);

    const restoredFolder = await database.get<RoutineFolder>('routine_folders').find(folder.id);
    expect(restoredFolder.name).toBe('Winter volume');
    const restoredTemplate = await database
      .get<WorkoutTemplate>('workout_templates')
      .find(template.id);
    expect(restoredTemplate.folderId).toBe(folder.id);
    expect(restoredTemplate.folderOrder).toBe(2);
    await expect(RestDayService.isRestDay(DAY)).resolves.toBe(true);

    const restoredBp = await database.get<HealthReading>('health_readings').find(bp.id);
    expect(restoredBp.systolicRaw).not.toBe('121');
    expect(restoredBp.contextRaw).not.toBe('Morning');
    await expect(restoredBp.getDecrypted()).resolves.toEqual({
      systolic: 121,
      diastolic: 78,
      context: 'Morning',
      note: 'After coffee',
    });
    const restoredGlucose = await database.get<HealthReading>('health_readings').find(glucose.id);
    await expect(restoredGlucose.getDecrypted()).resolves.toEqual({
      value: 94,
      context: 'Fasting',
    });
    const restoredPulse = await database.get<HealthReading>('health_readings').find(pulse.id);
    await expect(restoredPulse.getDecrypted()).resolves.toEqual({ value: 58 });
    expect(restoredGlucose.sourceRecordId).toBe('health-glucose-1');

    const restoredSettings = await ExerciseUserSettingsService.getFor('bench-press');
    expect(restoredSettings?.countBoth).toBe(true);
    expect(restoredSettings?.note).toBe('Dumbbells');
  });

  it('restores an older backup without v55 tables or columns', async () => {
    const oldDump = JSON.stringify({
      _exportVersion: 54,
      workout_templates: [
        {
          id: 'old-template',
          name: 'Old routine',
          is_archived: false,
          created_at: NOW,
          updated_at: NOW,
        },
      ],
      exercise_user_settings: [
        {
          id: 'old-settings',
          exercise_id: 'squat',
          weight_unit: 'kg',
          created_at: NOW,
          updated_at: NOW,
        },
      ],
    });

    expect(validateExportDump(JSON.parse(oldDump)).success).toBe(true);
    await restoreDatabase(oldDump);

    const oldTemplate = await database
      .get<WorkoutTemplate>('workout_templates')
      .find('old-template');
    expect(oldTemplate.name).toBe('Old routine');
    expect(oldTemplate.folderId ?? null).toBeNull();
    expect(oldTemplate.folderOrder ?? null).toBeNull();

    const oldSettings = await database
      .get<ExerciseUserSettings>('exercise_user_settings')
      .find('old-settings');
    expect(oldSettings.weightUnit).toBe('kg');
    expect(oldSettings.countBoth ?? null).toBeNull();

    expect(await database.get<RoutineFolder>('routine_folders').query().fetch()).toHaveLength(0);
    expect(await database.get<RestDay>('rest_days').query().fetch()).toHaveLength(0);
    expect(await database.get<HealthReading>('health_readings').query().fetch()).toHaveLength(0);
  });

  it('deleting a folder leaves its routines alive without a folder', async () => {
    const folder = await RoutineFolderService.create({ name: 'Plan' });
    const otherFolder = await RoutineFolderService.create({ name: 'Other' });
    const makeTemplate = (name: string, folderId?: string, folderOrder?: number) =>
      database.write(() =>
        database.get<WorkoutTemplate>('workout_templates').create((record) => {
          record.name = name;
          record.isArchived = false;
          record.folderId = folderId;
          record.folderOrder = folderOrder;
          record.createdAt = NOW;
          record.updatedAt = NOW;
        })
      );

    const inFolder = await makeTemplate('Push', folder.id, 0);
    const alsoInFolder = await makeTemplate('Pull', folder.id, 1);
    const inOther = await makeTemplate('Legs', otherFolder.id, 0);
    const unassigned = await makeTemplate('Home', undefined, undefined);

    await RoutineFolderService.deleteFolder(folder.id);

    const deletedFolder = await database.get<RoutineFolder>('routine_folders').find(folder.id);
    expect(deletedFolder.deletedAt).toEqual(expect.any(Number));
    expect((await RoutineFolderService.list()).map(({ id }) => id)).toEqual([otherFolder.id]);

    for (const [id, name] of [
      [inFolder.id, 'Push'],
      [alsoInFolder.id, 'Pull'],
    ] as const) {
      const template = await database.get<WorkoutTemplate>('workout_templates').find(id);
      expect(template.deletedAt ?? null).toBeNull();
      expect(template.name).toBe(name);
      expect(template.folderId ?? null).toBeNull();
      expect(template.folderOrder ?? null).toBeNull();
    }

    const otherTemplate = await database.get<WorkoutTemplate>('workout_templates').find(inOther.id);
    expect(otherTemplate.folderId).toBe(otherFolder.id);
    expect(otherTemplate.folderOrder).toBe(0);
    const homeTemplate = await database
      .get<WorkoutTemplate>('workout_templates')
      .find(unassigned.id);
    expect(homeTemplate.folderId ?? null).toBeNull();

    await RoutineFolderService.setTemplateFolder(unassigned.id, otherFolder.id, 4);
    const moved = await database.get<WorkoutTemplate>('workout_templates').find(unassigned.id);
    expect(moved.folderId).toBe(otherFolder.id);
    expect(moved.folderOrder).toBe(4);
  });

  it('keeps one live rest day per local day', async () => {
    const first = await RestDayService.markRestDay(DAY);
    const again = await RestDayService.markRestDay(DAY);
    expect(again.id).toBe(first.id);
    expect(await RestDayService.list()).toHaveLength(1);
    await expect(RestDayService.isRestDay(DAY)).resolves.toBe(true);

    const second = await RestDayService.markRestDay(NEXT_DAY);
    expect(await RestDayService.list()).toHaveLength(2);

    await RestDayService.unmarkRestDay(DAY);
    await expect(RestDayService.isRestDay(DAY)).resolves.toBe(false);
    const deleted = await database.get<RestDay>('rest_days').find(first.id);
    expect(deleted.deletedAt).toEqual(expect.any(Number));

    const reactivated = await RestDayService.markRestDay(DAY);
    expect(reactivated.id).toBe(first.id);
    expect(await RestDayService.list()).toHaveLength(2);

    const nextDayStart = localDayStartMs(NEXT_DAY);
    await database.write(() =>
      database.get<RestDay>('rest_days').create((record) => {
        record.date = nextDayStart;
        record.timezone = getTimezoneAt(nextDayStart);
        record.createdAt = NOW;
        record.updatedAt = NOW;
      })
    );
    expect(await RestDayService.list()).toHaveLength(3);
    await RestDayService.markRestDay(NEXT_DAY);
    const liveForNextDay = (await RestDayService.list()).filter(
      (row) => row.id === second.id || row.date === nextDayStart
    );
    expect(liveForNextDay).toHaveLength(1);

    await expect(RestDayService.toggleRestDay(DAY)).resolves.toBe(false);
    await expect(RestDayService.toggleRestDay(DAY)).resolves.toBe(true);
  });

  it('encrypts health readings and deduplicates Health source record ids', async () => {
    const glucose = await HealthReadingService.save({
      kind: 'glucose',
      measuredAt: NOW,
      source: 'health',
      sourceRecordId: 'hc-1',
      value: 94,
    });
    const updated = await HealthReadingService.save({
      kind: 'glucose',
      measuredAt: NOW + 1000,
      source: 'health',
      sourceRecordId: 'hc-1',
      value: 101,
    });
    expect(updated.id).toBe(glucose.id);
    expect(await HealthReadingService.listByKind('glucose')).toHaveLength(1);
    await expect(updated.getDecrypted()).resolves.toEqual({ value: 101 });
    expect((await HealthReadingService.findBySourceRecordId('hc-1'))?.id).toBe(glucose.id);

    await expect(
      HealthReadingService.save({
        kind: 'blood_pressure',
        measuredAt: NOW,
        systolic: 120,
      })
    ).rejects.toThrow();
    await expect(
      HealthReadingService.save({
        kind: 'resting_pulse',
        measuredAt: NOW,
        value: 58,
        source: 'health',
      })
    ).rejects.toThrow();

    const pulse = await HealthReadingService.save({
      kind: 'resting_pulse',
      measuredAt: NOW,
      value: 58,
    });
    await HealthReadingService.update(pulse.id, { value: 60, note: '  Calm  ' });
    await expect(pulse.getDecrypted()).resolves.toEqual({ value: 60, note: 'Calm' });
    await HealthReadingService.delete(pulse.id);
    const deletedPulse = await database.get<HealthReading>('health_readings').find(pulse.id);
    expect(deletedPulse.deletedAt).toEqual(expect.any(Number));
    expect((await HealthReadingService.list()).map(({ id }) => id)).toEqual([glucose.id]);
  });

  it('stores count_both only when chosen', async () => {
    await ExerciseUserSettingsService.update('ex-1', { countBoth: true });
    expect((await ExerciseUserSettingsService.getFor('ex-1'))?.countBoth).toBe(true);

    await ExerciseUserSettingsService.update('ex-1', { countBoth: false });
    expect(
      (await database.get<ExerciseUserSettings>('exercise_user_settings').query().fetch()).filter(
        (row) => row.deletedAt == null
      )
    ).toHaveLength(0);

    await ExerciseUserSettingsService.update('ex-2', { note: 'keep', countBoth: true });
    await ExerciseUserSettingsService.update('ex-2', { countBoth: false });
    const kept = await ExerciseUserSettingsService.getFor('ex-2');
    expect(kept?.note).toBe('keep');
    expect(kept?.countBoth == null).toBe(true);

    await ExerciseUserSettingsService.setCountBoth('ex-3', true);
    expect((await ExerciseUserSettingsService.getFor('ex-3'))?.countBoth).toBe(true);
  });

  it('stores week start and streak-at-risk settings', async () => {
    await expect(SettingsService.getWeekStart()).resolves.toBeNull();
    await SettingsService.setWeekStart(4);
    await expect(SettingsService.getWeekStart()).resolves.toBe(4);
    await SettingsService.setWeekStart(null);
    await expect(SettingsService.getWeekStart()).resolves.toBeNull();

    await expect(SettingsService.getStreakAtRiskNotice()).resolves.toBe(false);
    await SettingsService.setStreakAtRiskNotice(true);
    await expect(SettingsService.getStreakAtRiskNotice()).resolves.toBe(true);
  });

  it('clear app data empties the new tables', async () => {
    await RoutineFolderService.create({ name: 'Plan' });
    await RestDayService.markRestDay(DAY);
    await HealthReadingService.save({
      kind: 'resting_pulse',
      measuredAt: NOW,
      value: 58,
    });

    await clearAllAppData();

    expect(await database.get<RoutineFolder>('routine_folders').query().fetch()).toHaveLength(0);
    expect(await database.get<RestDay>('rest_days').query().fetch()).toHaveLength(0);
    expect(await database.get<HealthReading>('health_readings').query().fetch()).toHaveLength(0);
  });
});
