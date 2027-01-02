const mockReadHealthReadings = jest.fn();

jest.mock('@/services/healthReadings', () => ({
  requestHealthReadingPermission: jest.fn(async () => true),
  readHealthReadings: (...args: unknown[]) => mockReadHealthReadings(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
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

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import HealthReading from '@/database/models/HealthReading';
import { HealthReadingService } from '@/database/services/HealthReadingService';
import { SettingsService } from '@/database/services/SettingsService';
import { syncHealthReadings } from '@/services/healthReadingsSync';
import type { HealthReadingImport } from '@/utils/healthReadings';

const NOW = new Date(2026, 11, 31, 12, 0, 0).getTime();

function glucoseRecord(
  overrides: Partial<HealthReadingImport> & { sourceRecordId: string } = { sourceRecordId: 'hc-g1' }
): HealthReadingImport {
  return {
    kind: 'glucose',
    measuredAt: NOW - 60_000,
    timezone: '+02:00',
    value: 94,
    context: 'fasting',
    ...overrides,
  };
}

beforeEach(async () => {
  jest.clearAllMocks();
  await database.write(() => database.unsafeResetDatabase());
  mockReadHealthReadings.mockReset();
  mockReadHealthReadings.mockResolvedValue([]);
});

afterAll(() => {
  const adapter = database.adapter.underlyingAdapter as unknown as {
    _dispatcher: { _worker: { _bridge: { driver: { loki: { close: () => void } } } } };
  };
  adapter._dispatcher._worker._bridge.driver.loki.close();
});

describe('syncHealthReadings', () => {
  it('reads nothing while every Health Connect setting is off by default', async () => {
    mockReadHealthReadings.mockResolvedValue([glucoseRecord()]);

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 0 });

    expect(mockReadHealthReadings).not.toHaveBeenCalled();
    expect(await HealthReadingService.list()).toEqual([]);
  });

  it('reads only the kind that was turned on and stores it encrypted as Health', async () => {
    await SettingsService.set(SETTINGS.readHealthGlucose, true);
    mockReadHealthReadings.mockResolvedValue([glucoseRecord()]);

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 1 });

    expect(mockReadHealthReadings).toHaveBeenCalledTimes(1);
    expect(mockReadHealthReadings).toHaveBeenCalledWith('glucose', {
      startTime: NOW - 30 * 24 * 60 * 60 * 1000,
      endTime: NOW,
    });
    const [stored] = await HealthReadingService.list();
    expect(stored.kind).toBe('glucose');
    expect(stored.source).toBe('health');
    expect(stored.sourceRecordId).toBe('hc-g1');
    expect(stored.timezone).toBe('+02:00');
    expect(stored.valueRaw).not.toBe('94');
    await expect(stored.getDecrypted()).resolves.toEqual({ value: 94, context: 'fasting' });
  });

  it('keeps reading a kind after it is turned off again and never asks for another', async () => {
    await SettingsService.set(SETTINGS.readHealthBloodPressure, true);
    await SettingsService.set(SETTINGS.readHealthBloodPressure, false);
    await SettingsService.set(SETTINGS.readHealthRestingPulse, true);
    mockReadHealthReadings.mockResolvedValue([
      {
        kind: 'resting_pulse',
        sourceRecordId: 'hc-p1',
        measuredAt: NOW,
        timezone: '+00:00',
        value: 58,
      },
    ]);

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 1 });

    expect(mockReadHealthReadings).toHaveBeenCalledWith('resting_pulse', expect.anything());
    expect(mockReadHealthReadings).not.toHaveBeenCalledWith('blood_pressure', expect.anything());
    expect(mockReadHealthReadings).not.toHaveBeenCalledWith('glucose', expect.anything());
  });

  it('does not bring back a repeated record or overwrite the user edit', async () => {
    await SettingsService.set(SETTINGS.readHealthGlucose, true);
    mockReadHealthReadings.mockResolvedValue([glucoseRecord()]);
    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 1 });
    const [stored] = await HealthReadingService.list();
    await HealthReadingService.update(stored.id, { value: 101 });

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 0 });

    const live = await HealthReadingService.list();
    expect(live).toHaveLength(1);
    await expect(live[0].getDecrypted()).resolves.toEqual({ value: 101, context: 'fasting' });

    mockReadHealthReadings.mockResolvedValue([
      glucoseRecord({ sourceRecordId: 'hc-g2' }),
      glucoseRecord({ sourceRecordId: 'hc-g2' }),
    ]);
    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 1 });
    expect(await HealthReadingService.list()).toHaveLength(2);
  });

  it('does not bring back a deleted record, and undo restores it', async () => {
    await SettingsService.set(SETTINGS.readHealthGlucose, true);
    mockReadHealthReadings.mockResolvedValue([glucoseRecord()]);
    await syncHealthReadings({ now: NOW });
    const [stored] = await HealthReadingService.list();
    await HealthReadingService.delete(stored.id);

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 0 });

    expect(await HealthReadingService.list()).toEqual([]);
    expect(await HealthReadingService.findExistingSourceRecordIds(['hc-g1'])).toEqual(
      new Set(['hc-g1'])
    );
    const allRows = await database.get<HealthReading>('health_readings').query().fetch();
    expect(allRows).toHaveLength(1);

    await HealthReadingService.undoDelete(stored.id);
    const restored = await HealthReadingService.list();
    expect(restored).toHaveLength(1);
    expect(restored[0].id).toBe(stored.id);
    await expect(restored[0].getDecrypted()).resolves.toEqual({ value: 94, context: 'fasting' });

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 0 });
    expect(await HealthReadingService.list()).toHaveLength(1);
  });

  it('keeps syncing the other enabled kinds when one fails', async () => {
    await SettingsService.set(SETTINGS.readHealthBloodPressure, true);
    await SettingsService.set(SETTINGS.readHealthGlucose, true);
    mockReadHealthReadings.mockImplementation(async (kind: string) => {
      if (kind === 'blood_pressure') {
        throw new Error('read failed');
      }

      return kind === 'glucose' ? [glucoseRecord()] : [];
    });

    await expect(syncHealthReadings({ now: NOW })).resolves.toEqual({ imported: 1 });
    expect(await HealthReadingService.list()).toHaveLength(1);
  });
});
