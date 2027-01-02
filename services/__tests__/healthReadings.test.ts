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

import { HEALTH_READING_PERMISSIONS } from '@/services/healthReadingPermissions';
import { getTimezoneAt } from '@/utils/timezone';

const { isHealthReadingSupported, readHealthReadings, requestHealthReadingPermission } =
  jest.requireActual<typeof import('../healthReadings')>('../healthReadings.ts');

const START = new Date(2026, 11, 31, 8, 10, 0).getTime();
const RANGE = { startTime: START - 24 * 60 * 60 * 1000, endTime: START + 24 * 60 * 60 * 1000 };

function iso(ms: number) {
  return new Date(ms).toISOString();
}

function bloodPressure(input: {
  id?: string;
  time?: number;
  systolic?: number;
  diastolic?: number;
  offsetSeconds?: number;
}) {
  return {
    recordType: 'BloodPressure',
    time: iso(input.time ?? START),
    systolic: { inMillimetersOfMercury: input.systolic ?? 121 },
    diastolic: { inMillimetersOfMercury: input.diastolic ?? 78 },
    zoneOffset: input.offsetSeconds === undefined ? null : { totalSeconds: input.offsetSeconds },
    metadata: { id: input.id ?? 'bp-1', dataOrigin: 'com.watch.app' },
  };
}

function glucoseRecord(input: {
  id?: string;
  time?: number;
  mgdl?: number;
  mmol?: number;
  relation?: number;
}) {
  return {
    recordType: 'BloodGlucose',
    time: iso(input.time ?? START),
    level: {
      inMilligramsPerDeciliter: input.mgdl,
      inMillimolesPerLiter: input.mmol,
    },
    relationToMeal: input.relation ?? 2,
    metadata: { id: input.id ?? 'glu-1', dataOrigin: 'com.watch.app' },
  };
}

function restingPulse(input: { id?: string; time?: number; bpm?: number; offsetSeconds?: number }) {
  return {
    recordType: 'RestingHeartRate',
    time: iso(input.time ?? START),
    beatsPerMinute: input.bpm ?? 58,
    zoneOffset: input.offsetSeconds === undefined ? null : { totalSeconds: input.offsetSeconds },
    metadata: { id: input.id ?? 'pulse-1', dataOrigin: 'com.watch.app' },
  };
}

describe('Android health reading permissions', () => {
  it('reports health readings as supported', () => {
    expect(isHealthReadingSupported()).toBe(true);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetStatus.mockReturnValue('AVAILABLE');
    mockRequestPermissions.mockImplementation(async (permissions: unknown[]) => ({
      granted: permissions,
      denied: [],
    }));
  });

  it.each([
    ['blood_pressure', [{ accessType: 'read', recordType: 'BloodPressure' }]],
    ['glucose', [{ accessType: 'read', recordType: 'BloodGlucose' }]],
    ['resting_pulse', [{ accessType: 'read', recordType: 'RestingHeartRate' }]],
  ] as const)('asks only for the %s read permission', async (kind, expected) => {
    const granted = await requestHealthReadingPermission(kind);

    expect(granted).toBe(true);
    expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
    expect(mockRequestPermissions).toHaveBeenCalledWith(expected);
    expect(HEALTH_READING_PERMISSIONS[kind]).toEqual(expected);
  });

  it('reports a denial and initializes before asking', async () => {
    mockRequestPermissions.mockResolvedValueOnce({
      granted: [],
      denied: [{ accessType: 'read', recordType: 'BloodGlucose' }],
    });
    await expect(requestHealthReadingPermission('glucose')).resolves.toBe(false);

    mockGetStatus.mockReturnValue('NOT_INITIALIZED');
    mockInitialize.mockImplementationOnce(async () => {
      mockGetStatus.mockReturnValue('AVAILABLE');
    });
    await expect(requestHealthReadingPermission('resting_pulse')).resolves.toBe(true);
    expect(mockInitialize).toHaveBeenCalledTimes(1);
  });
});

describe('Android health reading reads', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetStatus.mockReturnValue('AVAILABLE');
    mockHasPermission.mockResolvedValue(true);
    mockReadRecords.mockResolvedValue({ records: [] });
  });

  it('reads blood pressure, keeping the source offset and skipping broken rows', async () => {
    mockReadRecords.mockResolvedValueOnce({
      records: [
        bloodPressure({ id: 'bp-1', offsetSeconds: 7200 }),
        bloodPressure({ id: 'bp-2', time: START + 1000 }),
        { ...bloodPressure({ id: '' }) },
        { ...bloodPressure({ id: 'bp-bad' }), systolic: { inMillimetersOfMercury: 0 } },
        { ...bloodPressure({ id: 'bp-no-time' }), time: 'not a date' },
      ],
    });

    const records = await readHealthReadings('blood_pressure', RANGE);

    expect(records).toEqual([
      {
        kind: 'blood_pressure',
        sourceRecordId: 'bp-1',
        measuredAt: START,
        timezone: '+02:00',
        systolic: 121,
        diastolic: 78,
      },
      {
        kind: 'blood_pressure',
        sourceRecordId: 'bp-2',
        measuredAt: START + 1000,
        timezone: getTimezoneAt(START + 1000),
        systolic: 121,
        diastolic: 78,
      },
    ]);
    expect(mockReadRecords).toHaveBeenCalledWith('BloodPressure', {
      operator: 'between',
      startTime: iso(RANGE.startTime),
      endTime: iso(RANGE.endTime),
    });
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it('maps glucose levels, moments and fallbacks', async () => {
    mockReadRecords.mockResolvedValueOnce({
      records: [
        glucoseRecord({ id: 'g1', mgdl: 94, relation: 2 }),
        glucoseRecord({ id: 'g2', mmol: 5.5, relation: 3 }),
        glucoseRecord({ id: 'g3', mgdl: 101, relation: 4 }),
        glucoseRecord({ id: 'g4', mgdl: 88, relation: 1 }),
        { ...glucoseRecord({ id: 'g5' }), level: {} },
      ],
    });

    const records = await readHealthReadings('glucose', RANGE);

    expect(records).toEqual([
      {
        kind: 'glucose',
        sourceRecordId: 'g1',
        measuredAt: START,
        timezone: getTimezoneAt(START),
        value: 94,
        context: 'fasting',
      },
      {
        kind: 'glucose',
        sourceRecordId: 'g2',
        measuredAt: START,
        timezone: getTimezoneAt(START),
        value: 99.09,
        context: 'before_eating',
      },
      {
        kind: 'glucose',
        sourceRecordId: 'g3',
        measuredAt: START,
        timezone: getTimezoneAt(START),
        value: 101,
        context: 'after_eating',
      },
      {
        kind: 'glucose',
        sourceRecordId: 'g4',
        measuredAt: START,
        timezone: getTimezoneAt(START),
        value: 88,
        context: 'other',
      },
    ]);
  });

  it('reads resting pulse and every page of records', async () => {
    mockReadRecords
      .mockResolvedValueOnce({
        records: [restingPulse({ id: 'p1', offsetSeconds: 3600 })],
        pageToken: 'next',
      })
      .mockResolvedValueOnce({
        records: [restingPulse({ id: 'p2', bpm: 60.4, time: START + 5000 })],
      });

    const records = await readHealthReadings('resting_pulse', RANGE);

    expect(records).toEqual([
      {
        kind: 'resting_pulse',
        sourceRecordId: 'p1',
        measuredAt: START,
        timezone: '+01:00',
        value: 58,
      },
      {
        kind: 'resting_pulse',
        sourceRecordId: 'p2',
        measuredAt: START + 5000,
        timezone: getTimezoneAt(START + 5000),
        value: 60,
      },
    ]);
    expect(mockReadRecords).toHaveBeenCalledWith('RestingHeartRate', expect.anything(), {
      pageToken: 'next',
    });
  });

  it('reads nothing without the read permission and never requests it', async () => {
    mockHasPermission.mockResolvedValue(false);

    await expect(readHealthReadings('blood_pressure', RANGE)).resolves.toEqual([]);
    expect(mockReadRecords).not.toHaveBeenCalled();
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });
});
