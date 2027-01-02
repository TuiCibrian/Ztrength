import { valuesFromDraft } from '@/components/workout/session/setDraft';
import { WorkoutSessionService } from '@/database/services/WorkoutSessionService';
import { database } from '@/database/database-instance';
import { MAX_NOTE_LENGTH } from '@/utils/noteText';
import { kgToDisplay } from '@/utils/unitConversion';

const mockRecords: Record<string, any> = {};
let mockSiblings: any[] = [];
let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => value),
    sortBy: jest.fn(),
    asc: 'asc',
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn((table: string) => ({
      find: jest.fn(async (id: string) => mockRecords[`${table}:${id}`]),
      query: jest.fn(() => ({ fetch: jest.fn(async () => mockSiblings) })),
    })),
    write: jest.fn((callback: () => unknown) => Promise.resolve(callback())),
    batch: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockAutonomy = jest.fn();
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getProgressionMode: jest.fn(async () => 'weight_first'),
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'workout_autonomy' ? mockAutonomy() : setting.defaultValue
    ),
  },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn(async () => 70) },
}));
let mockGym: any = null;
jest.mock('@/database/services/GymService', () => ({
  GymService: { getActiveGym: jest.fn(async () => mockGym) },
}));
jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {
    getWeightUnitsResolver: jest.fn(async () => () => mockUnits),
    getCountBothExerciseIds: jest.fn(async () => new Set<string>()),
  },
}));

const row = (id: string, setOrder: number, status: string, extra: Record<string, unknown> = {}) => {
  const record: any = {
    id,
    setOrder,
    logExerciseId: 'le-1',
    completionStatus: status,
    setType: 'normal',
    weight: 77,
    reps: 6,
    repsInReserve: 2,
    deletedAt: null,
    ...extra,
  };
  record.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
    updater(record);
    return record;
  });
  return record;
};

function install(sets: any[], equipmentType = 'barbell', mechanicType?: string) {
  mockSiblings = sets;
  for (const key of Object.keys(mockRecords)) {
    delete mockRecords[key];
  }
  for (const set of sets) {
    mockRecords[`workout_log_sets:${set.id}`] = set;
  }
  mockRecords['workout_logs:log-1'] = {
    id: 'log-1',
    completedAt: null,
    deletedAt: null,
    prepareUpdate: jest.fn((updater: (draft: any) => void) => {
      updater({});
      return {};
    }),
  };
  mockRecords['workout_log_exercises:le-1'] = {
    id: 'le-1',
    exerciseId: 'ex-1',
    workoutLogId: 'log-1',
    progressionJson: undefined,
  };
  mockRecords['exercises:ex-1'] = { id: 'ex-1', equipmentType, mechanicType };
}

const performed = { weight: 77, reps: 10, repsInReserve: 0 };

describe('WorkoutSessionService.saveSet re-targeting', () => {
  beforeEach(() => {
    mockGym = null;
    mockUnits = 'metric';
    mockAutonomy.mockResolvedValue('suggest');
  });

  it('persists the next set re-targeted from the one just performed, with its explanation', async () => {
    const [first, second] = [row('s1', 1, 'planned'), row('s2', 2, 'planned')];
    install([first, second]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', performed);

    expect(first.completionStatus).toBe('performed');
    expect(Number.isInteger(second.weight)).toBe(true);
    expect(JSON.parse(second.prescriptionJson)).toMatchObject({
      established: true,
      intraAdjustment: { cause: 'target_rir', field: 'weight' },
    });
  });

  it.each(['stretching', 'mobility', 'cardio'])(
    'does not re-target the next set of a %s exercise',
    async (mechanicType) => {
      const [first, second] = [
        row('s1', 1, 'planned', { weight: 0, reps: 10 }),
        row('s2', 2, 'planned', { weight: 0, reps: 10 }),
      ];
      install([first, second], 'bodyweight', mechanicType);

      await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
        weight: 0,
        reps: 10,
        repsInReserve: 0,
      });

      expect(first.completionStatus).toBe('performed');
      expect(second).toMatchObject({ weight: 0, reps: 10 });
      expect(second.prescriptionJson).toBeUndefined();
    }
  );

  it('changes nothing on the next set in manual mode', async () => {
    mockAutonomy.mockResolvedValue('manual');
    const [first, second] = [row('s1', 1, 'planned'), row('s2', 2, 'planned')];
    install([first, second]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', performed);

    expect(first.completionStatus).toBe('performed');
    expect(second).toMatchObject({ weight: 77, reps: 6 });
    expect(second.prescriptionJson).toBeUndefined();
  });

  it('rounds to whole pounds when the exercise is shown in pounds', async () => {
    mockUnits = 'imperial';
    const [first, second] = [row('s1', 1, 'planned'), row('s2', 2, 'planned')];
    install([first, second]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', performed);

    const shown = kgToDisplay(second.weight, 'imperial');
    expect(shown).toBeCloseTo(Math.round(shown), 6);
    expect(Number.isInteger(second.weight)).toBe(false);
  });

  it('snaps to a load the active gym can build', async () => {
    mockGym = {
      id: 'gym-1',
      barWeightKg: 20,
      plates: [
        { weightKg: 20, count: 20 },
        { weightKg: 10, count: 20 },
        { weightKg: 5, count: 20 },
        { weightKg: 2.5, count: 20 },
        { weightKg: 1.25, count: 20 },
      ],
      weightIncrementKg: 2.5,
      equipment: ['barbell'],
    };
    const [first, second] = [row('s1', 1, 'planned'), row('s2', 2, 'planned')];
    install([first, second]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', performed);

    expect(second.weight % 2.5).toBe(0);
  });

  it('does not re-target a working set from a warm-up', async () => {
    const warm = row('w', 1, 'planned', { setType: 'warmup', weight: 40, reps: 8 });
    const work = row('s2', 2, 'planned', { weight: 100, reps: 5 });
    install([warm, work]);

    await WorkoutSessionService.saveSet('log-1', 'w', 'performed', {
      weight: 40,
      reps: 8,
      repsInReserve: 4,
    });

    expect(work).toMatchObject({ weight: 100, reps: 5 });
  });

  it('re-targets the next set when a set in between is skipped', async () => {
    const [first, second, third] = [
      row('s1', 1, 'performed', performed),
      row('s2', 2, 'planned'),
      row('s3', 3, 'planned'),
    ];
    install([first, second, third]);

    await WorkoutSessionService.saveSet('log-1', 's2', 'skipped');

    expect(second.completionStatus).toBe('skipped');
    expect(JSON.parse(third.prescriptionJson)).toMatchObject({
      intraAdjustment: { cause: 'target_rir' },
    });
  });
});

describe('WorkoutSessionService.saveSetNote', () => {
  const liveLog = () => {
    const log: any = {
      id: 'log-1',
      completedAt: null,
      deletedAt: null,
      updatedAt: 1,
    };
    log.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
      updater(log);
      return log;
    });
    return log;
  };

  beforeEach(() => {
    (database.batch as jest.Mock).mockClear();
  });

  it('stores a trimmed note and bumps updatedAt on the set and its log', async () => {
    const set = row('s1', 1, 'performed', { setNote: undefined, updatedAt: 1 });
    install([set]);
    const log = liveLog();
    mockRecords['workout_logs:log-1'] = log;

    await WorkoutSessionService.saveSetNote('s1', '  Felt heavy  ');

    expect(set.setNote).toBe('Felt heavy');
    expect(set.updatedAt).toBeGreaterThan(1);
    expect(log.updatedAt).toBe(set.updatedAt);
    expect(database.batch).toHaveBeenCalledWith(set, log);
  });

  it('caps a note over the length limit', async () => {
    const set = row('s1', 1, 'performed', { setNote: undefined });
    install([set]);

    await WorkoutSessionService.saveSetNote('s1', 'n'.repeat(MAX_NOTE_LENGTH + 50));

    expect(set.setNote).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('clears the note to undefined when it is only whitespace', async () => {
    const set = row('s1', 1, 'performed', { setNote: 'Old note' });
    install([set]);

    await WorkoutSessionService.saveSetNote('s1', '   ');

    expect(set.setNote).toBeUndefined();
  });

  it('makes no write when the normalized note is unchanged', async () => {
    const set = row('s1', 1, 'performed', { setNote: 'Same' });
    install([set]);

    await WorkoutSessionService.saveSetNote('s1', '  Same  ');

    expect(set.prepareUpdate).not.toHaveBeenCalled();
    expect(database.batch).not.toHaveBeenCalled();
  });

  it.each([
    ['set', (sets: any) => (sets.set.deletedAt = 5)],
    ['exercise block', (sets: any) => (mockRecords['workout_log_exercises:le-1'].deletedAt = 5)],
    ['workout log', () => (mockRecords['workout_logs:log-1'] = { ...liveLog(), deletedAt: 5 })],
  ])('refuses to edit a note when the %s is soft-deleted and writes nothing', async (_, kill) => {
    const set = row('s1', 1, 'performed', { setNote: 'Keep' });
    install([set]);
    kill({ set });

    await expect(WorkoutSessionService.saveSetNote('s1', 'New')).rejects.toThrow(
      'Workout set is no longer editable'
    );

    expect(set.setNote).toBe('Keep');
    expect(database.batch).not.toHaveBeenCalled();
  });
});

describe('WorkoutSessionService.setSetType', () => {
  beforeEach(() => {
    (database.batch as jest.Mock).mockClear();
  });

  it('changes the type of a performed set and bumps the log', async () => {
    const set = row('s1', 1, 'performed', { setType: 'normal', weight: 80, reps: 8 });
    install([set]);
    const log = mockRecords['workout_logs:log-1'];
    log.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
      updater(log);
      return log;
    });

    await WorkoutSessionService.setSetType('s1', 'warmup');

    expect(set.setType).toBe('warmup');
    expect(log.updatedAt).toEqual(expect.any(Number));
    expect(database.batch).toHaveBeenCalledTimes(1);
  });

  it('marks a failure set 0 in reserve only when the person had not rated it', async () => {
    const unrated = row('s1', 1, 'performed', {
      setType: 'normal',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([unrated]);

    await WorkoutSessionService.setSetType('s1', 'failure');

    expect(unrated).toMatchObject({
      setType: 'failure',
      repsInReserve: 0,
      rirRecorded: true,
    });
    expect(JSON.parse(unrated.prescriptionJson)).toMatchObject({
      failureRir: true,
      plan: { weightKg: 80, reps: 8 },
      recommendation: { weightKg: 80, reps: 8 },
    });

    const rated = row('s2', 2, 'performed', {
      setType: 'normal',
      rirRecorded: true,
      repsInReserve: 2,
      weight: 80,
      reps: 8,
    });
    install([rated]);

    await WorkoutSessionService.setSetType('s2', 'failure');

    expect(rated).toMatchObject({ setType: 'failure', repsInReserve: 2, rirRecorded: true });
  });

  it('clears on changing back only a 0 in reserve the failure type set', async () => {
    const auto = row('s1', 1, 'performed', {
      setType: 'failure',
      repsInReserve: 0,
      rirRecorded: true,
      prescriptionJson: JSON.stringify({
        plan: { weightKg: 80, reps: 8 },
        recommendation: { weightKg: 80, reps: 8 },
        failureRir: true,
        override: 'manual',
      }),
    });
    install([auto]);

    await WorkoutSessionService.setSetType('s1', 'normal');

    expect(auto).toMatchObject({
      setType: 'normal',
      repsInReserve: 0,
      rirRecorded: false,
    });
    expect(JSON.parse(auto.prescriptionJson)).toEqual({
      plan: { weightKg: 80, reps: 8 },
      recommendation: { weightKg: 80, reps: 8 },
      override: 'manual',
    });

    const rated = row('s2', 2, 'performed', {
      setType: 'failure',
      repsInReserve: 0,
      rirRecorded: true,
      prescriptionJson: JSON.stringify({
        plan: { weightKg: 80, reps: 8 },
        recommendation: { weightKg: 80, reps: 8 },
      }),
    });
    install([rated]);

    await WorkoutSessionService.setSetType('s2', 'drop_set');

    expect(rated).toMatchObject({
      setType: 'drop_set',
      repsInReserve: 0,
      rirRecorded: true,
    });
    expect(JSON.parse(rated.prescriptionJson)).not.toHaveProperty('failureRir');
  });

  it('marks a failure set 0 in reserve when it is saved without a rating, but keeps a rating', async () => {
    const unrated = row('s1', 1, 'performed', {
      setType: 'failure',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([unrated]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', { weight: 80, reps: 8 });

    expect(unrated).toMatchObject({ repsInReserve: 0, rirRecorded: true });
    expect(JSON.parse(unrated.prescriptionJson)).toMatchObject({ failureRir: true });

    const rated = row('s2', 2, 'performed', {
      setType: 'failure',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([rated]);

    await WorkoutSessionService.saveSet('log-1', 's2', 'performed', {
      weight: 80,
      reps: 8,
      repsInReserve: 2,
    });

    expect(rated).toMatchObject({ repsInReserve: 2, rirRecorded: true });
    expect(JSON.parse(rated.prescriptionJson)).not.toHaveProperty('failureRir');
  });

  it('drops the automatic failure marker when the person saves another effort', async () => {
    const auto = row('s1', 1, 'performed', {
      setType: 'failure',
      repsInReserve: 0,
      rirRecorded: true,
      prescriptionJson: JSON.stringify({
        plan: { weightKg: 80, reps: 8 },
        recommendation: { weightKg: 80, reps: 8 },
        failureRir: true,
      }),
    });
    install([auto]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
      weight: 80,
      reps: 8,
      repsInReserve: 2,
    });

    expect(auto).toMatchObject({ repsInReserve: 2, rirRecorded: true });
    expect(JSON.parse(auto.prescriptionJson)).not.toHaveProperty('failureRir');
  });

  it('keeps an explicitly rated 0 in reserve when the failure set changes back', async () => {
    const set = row('s1', 1, 'performed', {
      setType: 'failure',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([set]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', { weight: 80, reps: 8 });
    expect(JSON.parse(set.prescriptionJson)).toMatchObject({ failureRir: true });

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
      weight: 80,
      reps: 8,
      repsInReserve: 0,
    });
    expect(JSON.parse(set.prescriptionJson)).not.toHaveProperty('failureRir');

    await WorkoutSessionService.setSetType('s1', 'normal');
    expect(set).toMatchObject({ setType: 'normal', repsInReserve: 0, rirRecorded: true });
  });

  it('clears the automatic failure marker when RPE 10 saves an explicit 0 in reserve', async () => {
    const set = row('s1', 1, 'performed', {
      setType: 'failure',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([set]);
    const values = valuesFromDraft(
      { weight: '80', reps: '8', rpe: '10' },
      'metric',
      'en-US',
      false
    );

    expect(values.repsInReserve).toBe(0);
    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', values);
    expect(JSON.parse(set.prescriptionJson)).not.toHaveProperty('failureRir');

    await WorkoutSessionService.setSetType('s1', 'normal');
    expect(set).toMatchObject({ setType: 'normal', repsInReserve: 0, rirRecorded: true });
  });

  it('still clears the unrated automatic 0 when the failure set changes back', async () => {
    const set = row('s1', 1, 'performed', {
      setType: 'failure',
      rirRecorded: false,
      weight: 80,
      reps: 8,
    });
    install([set]);

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', { weight: 80, reps: 8 });
    expect(JSON.parse(set.prescriptionJson)).toMatchObject({ failureRir: true });

    await WorkoutSessionService.setSetType('s1', 'normal');
    expect(set).toMatchObject({ setType: 'normal', repsInReserve: 0, rirRecorded: false });
    expect(JSON.parse(set.prescriptionJson)).not.toHaveProperty('failureRir');
  });

  it('rejects an unknown type, a completed session and a deleted set', async () => {
    const set = row('s1', 1, 'performed', { setType: 'normal' });
    install([set]);

    await expect(WorkoutSessionService.setSetType('s1', 'myo_rep' as never)).rejects.toThrow(
      'Invalid set type'
    );

    mockRecords['workout_logs:log-1'].completedAt = 5;
    await expect(WorkoutSessionService.setSetType('s1', 'warmup')).rejects.toThrow(
      'Session is no longer editable'
    );

    mockRecords['workout_logs:log-1'].completedAt = null;
    set.deletedAt = 5;
    await expect(WorkoutSessionService.setSetType('s1', 'warmup')).rejects.toThrow(
      'Session is no longer editable'
    );
  });
});

describe('WorkoutSessionService.saveSet tracking fields', () => {
  beforeEach(() => {
    mockGym = null;
    mockUnits = 'metric';
    mockAutonomy.mockResolvedValue('suggest');
  });

  it('stores only the fields of the type and zeroes a stale target reps value', async () => {
    const timed = row('s1', 1, 'planned', {
      weight: 40,
      reps: 12,
      durationS: undefined,
      distanceM: 99,
    });
    install([timed], 'bodyweight', 'isolation');
    mockRecords['exercises:ex-1'].trackingType = 'duration';

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
      weight: 40,
      reps: 12,
      durationS: 90,
      distanceM: 99,
    });

    expect(timed).toMatchObject({ weight: 0, reps: 0, durationS: 90, distanceM: 0 });
  });

  it('rejects a time set without time and a distance set without distance', async () => {
    const timed = row('s1', 1, 'planned', { durationS: 45 });
    install([timed]);
    mockRecords['exercises:ex-1'].trackingType = 'duration';

    await expect(
      WorkoutSessionService.saveSet('log-1', 's1', 'performed', { weight: 0, reps: 10 })
    ).rejects.toThrow('Invalid set duration');

    const distance = row('s2', 2, 'planned', { durationS: 60, distanceM: 100 });
    install([distance]);
    mockRecords['exercises:ex-1'].trackingType = 'distance_duration';
    await expect(
      WorkoutSessionService.saveSet('log-1', 's2', 'performed', {
        weight: 0,
        reps: 0,
        durationS: 60,
      })
    ).rejects.toThrow('Invalid set distance');
  });

  it('allows assistance above body weight and stores the time with weight for a loaded hold', async () => {
    const assisted = row('s1', 1, 'planned');
    install([assisted], 'bodyweight', 'compound');
    mockRecords['exercises:ex-1'].trackingType = 'bodyweight_assisted';

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
      weight: 200,
      reps: 8,
    });
    expect(assisted).toMatchObject({ weight: 200, reps: 8, durationS: 0, distanceM: 0 });

    const hold = row('s2', 2, 'planned');
    install([hold]);
    mockRecords['exercises:ex-1'].trackingType = 'duration_weight';
    await WorkoutSessionService.saveSet('log-1', 's2', 'performed', {
      weight: 15,
      reps: 9,
      durationS: 45,
      distanceM: 9,
    });
    expect(hold).toMatchObject({ weight: 15, reps: 0, durationS: 45, distanceM: 0 });
  });

  it('never rewrites an old set when its status changes without values', async () => {
    const legacy = row('s1', 1, 'performed', {
      weight: 0,
      reps: 60,
      durationS: undefined,
      distanceM: undefined,
    });
    install([legacy], 'bodyweight', 'isolation');
    mockRecords['exercises:ex-1'].trackingType = 'duration';

    await WorkoutSessionService.saveSet('log-1', 's1', 'planned');

    expect(legacy).toMatchObject({ reps: 60, weight: 0 });
    expect(legacy.durationS).toBeUndefined();
    expect(legacy.distanceM).toBeUndefined();
  });

  it('rejects a planned typed set that lacks the values of its type instead of saving it as v8', async () => {
    const planned = row('s1', 1, 'planned', {
      weight: 12,
      reps: 60,
      durationS: undefined,
      distanceM: undefined,
    });
    install([planned], 'bodyweight', 'isolation');
    mockRecords['exercises:ex-1'].trackingType = 'duration';

    await expect(
      WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
        weight: 12,
        reps: 65,
        durationS: 0,
      })
    ).rejects.toThrow('Invalid set duration');

    const plannedDistance = row('s2', 2, 'planned', {
      weight: 0,
      reps: 14,
      durationS: undefined,
      distanceM: undefined,
    });
    install([plannedDistance], 'bodyweight', 'isolation');
    mockRecords['exercises:ex-1'].trackingType = 'distance_duration';

    await expect(
      WorkoutSessionService.saveSet('log-1', 's2', 'performed', {
        weight: 0,
        reps: 0,
        durationS: 60,
      })
    ).rejects.toThrow('Invalid set distance');
  });

  it('saves an already performed legacy set as v8 and keeps its typed fields absent', async () => {
    const legacy = row('s1', 1, 'performed', {
      weight: 12,
      reps: 60,
      durationS: undefined,
      distanceM: undefined,
    });
    install([legacy], 'bodyweight', 'isolation');
    mockRecords['exercises:ex-1'].trackingType = 'duration';

    await WorkoutSessionService.saveSet('log-1', 's1', 'performed', {
      weight: 12,
      reps: 65,
      durationS: 0,
    });

    expect(legacy).toMatchObject({
      completionStatus: 'performed',
      weight: 12,
      reps: 65,
    });
    expect(legacy.durationS).toBeUndefined();
    expect(legacy.distanceM).toBeUndefined();
  });
});
