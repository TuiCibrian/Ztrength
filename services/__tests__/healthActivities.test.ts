const mockGetStatus = jest.fn(() => 'AVAILABLE');
const mockInitialize = jest.fn(async () => undefined);
const mockHasPermission = jest.fn(async () => true);
const mockRequestPermissions = jest.fn(async (permissions: unknown[]) => ({
  granted: permissions,
  denied: [],
}));
const mockReadRecords = jest.fn();

jest.mock('@/services/healthConnect', () => ({
  HealthConnectStatus: {
    NOT_INITIALIZED: 'NOT_INITIALIZED',
    INITIALIZING: 'INITIALIZING',
    AVAILABLE: 'AVAILABLE',
    NOT_SUPPORTED: 'NOT_SUPPORTED',
    NOT_INSTALLED: 'NOT_INSTALLED',
    ERROR: 'ERROR',
  },
  healthConnectService: {
    getStatus: () => mockGetStatus(),
    initializeHealthConnect: () => mockInitialize(),
    hasPermissionForRecordType: (...args: unknown[]) => mockHasPermission(...args),
    requestPermissions: (permissions: unknown[]) => mockRequestPermissions(permissions),
    readRecords: (...args: unknown[]) => mockReadRecords(...args),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

import {
  HEALTH_ACTIVITY_READ_PERMISSIONS,
  REQUIRED_HEALTH_PERMISSIONS,
} from '@/services/healthPermissionsShared';
import { getTimezoneAt } from '@/utils/timezone';

const { readHealthActivities, requestHealthActivityPermissions } =
  jest.requireActual<typeof import('../healthActivities')>('../healthActivities.ts');

const MINUTE = 60_000;
const START = new Date(2026, 5, 15, 8, 0, 0).getTime();
const RANGE = { startTime: START - 24 * 60 * MINUTE, endTime: START + 24 * 60 * MINUTE };

function iso(ms: number) {
  return new Date(ms).toISOString();
}

function session(input: {
  id?: string;
  origin?: string;
  exerciseType?: number;
  start?: number;
  end?: number;
  title?: string;
  offsetSeconds?: number;
}) {
  return {
    recordType: 'ExerciseSession',
    startTime: iso(input.start ?? START),
    endTime: iso(input.end ?? START + 31 * MINUTE),
    exerciseType: input.exerciseType ?? 56,
    title: input.title ?? 'Morning run',
    startZoneOffset:
      input.offsetSeconds === undefined ? null : { totalSeconds: input.offsetSeconds },
    metadata: { id: input.id ?? 'hc-1', dataOrigin: input.origin ?? 'com.watch.app' },
  };
}

function distance(input: { meters: number; origin?: string; start?: number; end?: number }) {
  return {
    recordType: 'Distance',
    startTime: iso(input.start ?? START),
    endTime: iso(input.end ?? START + 31 * MINUTE),
    distance: { inMeters: input.meters },
    metadata: { id: 'd1', dataOrigin: input.origin ?? 'com.watch.app' },
  };
}

function calories(input: { kcal: number; origin?: string; start?: number; end?: number }) {
  return {
    recordType: 'TotalCaloriesBurned',
    startTime: iso(input.start ?? START),
    endTime: iso(input.end ?? START + 31 * MINUTE),
    energy: { inKilocalories: input.kcal },
    metadata: { id: 'c1', dataOrigin: input.origin ?? 'com.watch.app' },
  };
}

function healthReturns(byType: Record<string, unknown[]>) {
  mockReadRecords.mockImplementation(async (type: string) => ({
    records: byType[type] ?? [],
  }));
}

describe('Android health activity permissions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetStatus.mockReturnValue('AVAILABLE');
    mockHasPermission.mockResolvedValue(true);
    mockRequestPermissions.mockImplementation(async (permissions: unknown[]) => ({
      granted: permissions,
      denied: [],
    }));
  });

  it('asks only for the new read permissions when turned on', async () => {
    const granted = await requestHealthActivityPermissions();

    expect(granted).toBe(true);
    expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
    expect(mockRequestPermissions).toHaveBeenCalledWith([
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'Distance' },
      { accessType: 'read', recordType: 'TotalCaloriesBurned' },
    ]);
    expect(HEALTH_ACTIVITY_READ_PERMISSIONS).toEqual([
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'Distance' },
      { accessType: 'read', recordType: 'TotalCaloriesBurned' },
    ]);
    expect(REQUIRED_HEALTH_PERMISSIONS).not.toContainEqual({
      accessType: 'read',
      recordType: 'ExerciseSession',
    });
    expect(REQUIRED_HEALTH_PERMISSIONS).not.toContainEqual({
      accessType: 'read',
      recordType: 'Distance',
    });
  });

  it('reports a denial when any requested type is denied', async () => {
    mockRequestPermissions.mockResolvedValueOnce({
      granted: [],
      denied: [{ accessType: 'read', recordType: 'ExerciseSession' }],
    });

    await expect(requestHealthActivityPermissions()).resolves.toBe(false);
  });

  it('initializes Health Connect before asking', async () => {
    mockGetStatus.mockReturnValue('NOT_INITIALIZED');
    mockInitialize.mockImplementationOnce(async () => {
      mockGetStatus.mockReturnValue('AVAILABLE');
    });

    await expect(requestHealthActivityPermissions()).resolves.toBe(true);
    expect(mockInitialize).toHaveBeenCalledTimes(1);
  });
});

describe('Android health activity reading', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetStatus.mockReturnValue('AVAILABLE');
    mockHasPermission.mockResolvedValue(true);
    healthReturns({});
  });

  it('reads sessions, distance and calories, keeping the source offset and ignoring own origin', async () => {
    healthReturns({
      ExerciseSession: [
        session({ offsetSeconds: 7200 }),
        session({ id: 'hc-self', origin: 'com.ztrength.app' }),
        session({ id: 'hc-strength', exerciseType: 70 }),
      ],
      Distance: [
        distance({ meters: 5200 }),
        distance({ meters: 9999, origin: 'com.ztrength.app' }),
        distance({ meters: 1000, origin: 'com.other.app' }),
      ],
      TotalCaloriesBurned: [
        calories({ kcal: 410 }),
        calories({ kcal: 300, origin: 'com.ztrength.app' }),
        calories({ kcal: 200, origin: 'com.other.app' }),
      ],
    });

    const records = await readHealthActivities(RANGE);

    expect(records).toEqual([
      {
        sourceRecordId: 'hc-1',
        healthType: 'running',
        sport: 'run',
        title: 'Morning run',
        startedAt: START,
        endedAt: START + 31 * MINUTE,
        timezone: '+02:00',
        distanceM: 5200,
        caloriesKcal: 410,
      },
    ]);
    expect(mockRequestPermissions).not.toHaveBeenCalled();
    expect(mockReadRecords).toHaveBeenCalledWith('ExerciseSession', {
      operator: 'between',
      startTime: iso(RANGE.startTime),
      endTime: iso(RANGE.endTime),
    });
  });

  it('leaves distance and calories empty when their permission is missing', async () => {
    mockHasPermission.mockImplementation(
      async (recordType: string) => recordType === 'ExerciseSession'
    );
    healthReturns({
      ExerciseSession: [session({})],
      Distance: [distance({ meters: 5200 })],
      TotalCaloriesBurned: [calories({ kcal: 410 })],
    });

    const records = await readHealthActivities(RANGE);

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ distanceM: null, caloriesKcal: null });
    expect(mockReadRecords).not.toHaveBeenCalledWith('Distance', expect.anything());
    expect(mockReadRecords).not.toHaveBeenCalledWith('TotalCaloriesBurned', expect.anything());
  });

  it('reads nothing without the exercise session permission and never requests it', async () => {
    mockHasPermission.mockResolvedValue(false);

    await expect(readHealthActivities(RANGE)).resolves.toEqual([]);
    expect(mockReadRecords).not.toHaveBeenCalled();
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it('uses the device offset when the session has no zone offset', async () => {
    healthReturns({ ExerciseSession: [session({})] });

    const [record] = await readHealthActivities(RANGE);

    expect(record?.timezone).toBe(getTimezoneAt(START));
    expect(record?.distanceM).toBeNull();
    expect(record?.caloriesKcal).toBeNull();
  });

  it('reads every page of records', async () => {
    mockReadRecords
      .mockResolvedValueOnce({
        records: [session({ id: 'hc-1' })],
        pageToken: 'next',
      })
      .mockResolvedValueOnce({
        records: [
          session({
            id: 'hc-2',
            start: START + 2 * 60 * MINUTE,
            end: START + 2 * 60 * MINUTE + 30 * MINUTE,
          }),
        ],
      });

    const records = await readHealthActivities(RANGE);

    expect(records.map((record) => record.sourceRecordId)).toEqual(['hc-1', 'hc-2']);
    expect(mockReadRecords).toHaveBeenCalledWith('ExerciseSession', expect.anything(), {
      pageToken: 'next',
    });
  });
});
