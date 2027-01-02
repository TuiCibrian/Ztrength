const mockReadHealthActivities = jest.fn();
const mockWriteWorkoutToHealthConnect = jest.fn(async () => undefined);

jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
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
jest.mock('@/database/services/SettingsService', () => {
  const store = new Map<string, string>();
  return {
    SettingsService: {
      get: jest.fn(async (setting: any) => {
        const raw = store.get(setting.type);
        return raw === undefined ? setting.defaultValue : setting.parse(raw);
      }),
      set: jest.fn(async (setting: any, value: unknown) => {
        store.set(setting.type, setting.serialize(value));
      }),
    },
  };
});
jest.mock('@/services/healthActivities', () => ({
  requestHealthActivityPermissions: jest.fn(async () => true),
  readHealthActivities: (...args: unknown[]) => mockReadHealthActivities(...args),
}));
jest.mock('@/services/healthConnectWorkout', () => ({
  writeWorkoutToHealthConnect: (...args: unknown[]) => mockWriteWorkoutToHealthConnect(...args),
}));
jest.mock('@/services/notificationReplan', () => ({
  replanTrainingNotifications: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: {
    t: (key: string) => key,
    language: 'en-US',
    resolvedLanguage: 'en-US',
  },
}));

import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type HealthActivityDecision from '@/database/models/HealthActivityDecision';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { CardioLogService } from '@/database/services/CardioLogService';
import { SettingsService } from '@/database/services/SettingsService';
import {
  addHealthActivity,
  dismissHealthActivity,
  syncHealthActivities,
} from '@/services/healthActivitiesSync';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import type { HealthActivityRecord } from '@/utils/healthActivities';

const MINUTE = 60_000;
const NOW = new Date(2026, 5, 15, 20, 0, 0).getTime();
const START = new Date(2026, 5, 15, 8, 0, 0).getTime();

function runRecord(overrides: Partial<HealthActivityRecord> = {}): HealthActivityRecord {
  const startedAt = overrides.startedAt ?? START;
  return {
    sourceRecordId: 'hc-run-1',
    healthType: 'running',
    sport: 'run',
    title: 'Morning run',
    startedAt,
    endedAt: startedAt + 31 * MINUTE,
    timezone: '+02:00',
    distanceM: 5200,
    caloriesKcal: 410,
    ...overrides,
  };
}

async function enable(options: { ask?: boolean } = {}) {
  await SettingsService.set(SETTINGS.readHealthActivities, true);
  await SettingsService.set(SETTINGS.healthActivitiesAskBeforeAdding, options.ask ?? true);
}

async function allLogs(): Promise<WorkoutLog[]> {
  return database.get<WorkoutLog>('workout_logs').query().fetch();
}

async function allDecisions(): Promise<HealthActivityDecision[]> {
  return database.get<HealthActivityDecision>('health_activity_decisions').query().fetch();
}

beforeEach(async () => {
  jest.clearAllMocks();
  await database.write(() => database.unsafeResetDatabase());
  mockReadHealthActivities.mockReset();
  mockReadHealthActivities.mockResolvedValue([]);
  mockWriteWorkoutToHealthConnect.mockReset();
  mockWriteWorkoutToHealthConnect.mockResolvedValue(undefined);
  await enable();
});

afterAll(() => {
  const adapter = database.adapter.underlyingAdapter as unknown as {
    _dispatcher: { _worker: { _bridge: { driver: { loki: { close: () => void } } } } };
  };
  adapter._dispatcher._worker._bridge.driver.loki.close();
});

describe('syncHealthActivities', () => {
  it('does not read when bringing activities is off', async () => {
    await SettingsService.set(SETTINGS.readHealthActivities, false);
    const record = runRecord();
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(mockReadHealthActivities).not.toHaveBeenCalled();
    expect(overview).toEqual({ pending: [], logged: [] });
  });

  it('leaves records to review when ask before adding is on', async () => {
    const record = runRecord();
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview).toEqual({ pending: [record], logged: [] });
    expect(mockReadHealthActivities).toHaveBeenCalledWith({
      startTime: localDayStartMs(new Date(2026, 5, 2)),
      endTime: localDayClosedRangeMaxMs(new Date(NOW)),
    });
    expect(await allLogs()).toHaveLength(0);
    expect(await allDecisions()).toHaveLength(0);
  });

  it('adds records alone with ask off, remembers them and never counts them twice', async () => {
    await enable({ ask: false });
    const record = runRecord();
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview.pending).toEqual([]);
    expect(overview.logged).toHaveLength(1);
    expect(overview.logged[0]).toMatchObject({ record, sport: 'run' });
    const logs = await allLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      type: 'cardio',
      activity: 'run',
      workoutName: 'workout.activity.sports.run',
      effort: 'normal',
      distanceM: 5200,
      caloriesBurned: 410,
      timezone: '+02:00',
      startedAt: START,
      completedAt: START + 31 * MINUTE,
    });
    expect(overview.logged[0].workoutId).toBe(logs[0].id);
    expect(await allDecisions()).toEqual([
      expect.objectContaining({
        sourceRecordId: 'hc-run-1',
        decision: 'added',
        workoutId: logs[0].id,
      }),
    ]);
    expect(mockWriteWorkoutToHealthConnect).not.toHaveBeenCalled();

    const again = await syncHealthActivities({ now: NOW + 1_000 });
    expect(again.logged).toHaveLength(1);
    expect(await allLogs()).toHaveLength(1);
    expect(await allDecisions()).toHaveLength(1);
  });

  it('shows an activity overlapping a local one as already logged and keeps the local one', async () => {
    await enable({ ask: false });
    const localStart = START + 10 * MINUTE;
    const local = await CardioLogService.logCardioSession({
      activity: 'run',
      workoutName: 'My own run',
      durationS: 31 * 60,
      startedAt: localStart,
      distanceM: 6000,
      caloriesOverride: 450,
      effort: 'normal',
      exportToHealth: false,
    });
    const record = runRecord();
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview.pending).toEqual([]);
    expect(overview.logged).toEqual([{ record, sport: 'run', workoutId: local.id }]);
    const logs = await allLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      id: local.id,
      workoutName: 'My own run',
      distanceM: 6000,
      caloriesBurned: 450,
    });
    expect(await allDecisions()).toHaveLength(0);
  });

  it('remembers an added activity after its workout is deleted', async () => {
    await enable({ ask: false });
    const record = runRecord();
    const log = await addHealthActivity(record);
    await database.write(async () => {
      await log.update((row) => {
        row.deletedAt = Date.now();
        row.updatedAt = Date.now();
      });
    });
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview).toEqual({ pending: [], logged: [] });
    expect(await allLogs()).toHaveLength(1);
    expect(await allDecisions()).toEqual([
      expect.objectContaining({
        sourceRecordId: record.sourceRecordId,
        decision: 'added',
        workoutId: log.id,
      }),
    ]);
  });

  it('remembers a dismissed activity and never adds it later', async () => {
    await enable({ ask: false });
    const record = runRecord();
    await dismissHealthActivity(record);
    mockReadHealthActivities.mockResolvedValue([record]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview).toEqual({ pending: [], logged: [] });
    expect(await allLogs()).toHaveLength(0);
    expect(await allDecisions()).toEqual([
      expect.objectContaining({ sourceRecordId: record.sourceRecordId, decision: 'dismissed' }),
    ]);
  });

  it('asks about two overlapping source records even with ask off', async () => {
    await enable({ ask: false });
    const first = runRecord({ sourceRecordId: 'hc-1' });
    const second = runRecord({
      sourceRecordId: 'hc-2',
      startedAt: START + 5 * MINUTE,
    });
    mockReadHealthActivities.mockResolvedValue([first, second]);

    const overview = await syncHealthActivities({ now: NOW });

    expect(overview.pending).toHaveLength(2);
    expect(overview.logged).toEqual([]);
    expect(await allLogs()).toHaveLength(0);

    await dismissHealthActivity(first);
    const afterDismiss = await syncHealthActivities({ now: NOW + 1_000 });

    expect(afterDismiss.pending).toEqual([]);
    expect(afterDismiss.logged).toEqual([
      { record: second, sport: 'run', workoutId: expect.any(String) },
    ]);
    expect(await allLogs()).toHaveLength(1);
  });

  it('passes an activity the error through so the screen can show its error state', async () => {
    mockReadHealthActivities.mockRejectedValueOnce(new Error('read failed'));

    await expect(syncHealthActivities({ now: NOW })).rejects.toThrow('read failed');
  });
});

describe('addHealthActivity with missing weight and calories', () => {
  it('still logs the sport with its distance and no calories if none were read', async () => {
    const record = runRecord({ caloriesKcal: null, distanceM: null });
    const log = await addHealthActivity(record);

    expect(log).toMatchObject({
      activity: 'run',
      effort: 'normal',
    });
    expect(log.caloriesBurned ?? undefined).toBeUndefined();
    expect(log.distanceM ?? undefined).toBeUndefined();
  });
});

describe('dismissed decision lookup', () => {
  it('finds the live decision after recording it', async () => {
    const record = runRecord();
    await dismissHealthActivity(record);
    const rows = await database
      .get<HealthActivityDecision>('health_activity_decisions')
      .query(Q.where('source_record_id', record.sourceRecordId))
      .fetch();
    expect(rows).toHaveLength(1);
  });
});
