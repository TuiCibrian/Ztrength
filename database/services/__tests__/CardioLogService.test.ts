import { database } from '@/database/database-instance';
import { CardioLogService } from '@/database/services/CardioLogService';
import { replanTrainingNotifications } from '@/services/notificationReplan';
import { activityLogContribution } from '@/utils/activityTarget';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    gte: jest.fn((value: any) => value),
    lte: jest.fn((value: any) => value),
    oneOf: jest.fn((values: any[]) => values),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
    take: jest.fn((count: number) => count),
    skip: jest.fn((count: number) => count),
    desc: 'desc' as const,
    asc: 'asc' as const,
  },
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('../../database-instance', () => {
  const mockQuery = {
    fetch: jest.fn().mockResolvedValue([]),
    extend: jest.fn().mockReturnThis(),
  };

  const mockCollection = {
    query: jest.fn().mockReturnValue(mockQuery),
    find: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    prepareCreate: jest.fn().mockReturnValue({}),
    fetch: jest.fn().mockResolvedValue([]),
  };

  const mockCallWriter = jest.fn((work: () => unknown) => Promise.resolve(work()));
  const mockWriter = { callWriter: mockCallWriter } as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
    __callWriter: mockCallWriter,
  };
});

jest.mock('../UserMetricService', () => ({
  UserMetricService: {
    getLatest: jest.fn().mockResolvedValue(null),
    getUserBodyWeightKgForVolume: jest.fn().mockResolvedValue(0),
  },
}));

jest.mock('@/services/healthConnectWorkout', () => ({
  writeWorkoutToHealthConnect: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/notificationReplan', () => ({
  replanTrainingNotifications: jest.fn(),
}));

const mockDatabase = database as jest.Mocked<typeof database>;

const collection = (overrides: { fetch?: jest.Mock; find?: jest.Mock } = {}) => ({
  create: jest.fn().mockResolvedValue({}),
  find: overrides.find ?? jest.fn().mockResolvedValue(null),
  prepareCreate: jest.fn().mockReturnValue({}),
  query: jest.fn().mockReturnValue({
    extend: jest.fn().mockReturnThis(),
    fetch: overrides.fetch ?? jest.fn().mockResolvedValue([]),
  }),
});

describe('CardioLogService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('logCardioSession', () => {
    const { UserMetricService } = jest.requireMock('../UserMetricService') as {
      UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
    };
    const { writeWorkoutToHealthConnect } = jest.requireMock('@/services/healthConnectWorkout') as {
      writeWorkoutToHealthConnect: jest.Mock;
    };

    function captureCreates() {
      const created: Record<string, any[]> = {};
      mockDatabase.get.mockImplementation((table: string) => {
        return {
          ...collection(),
          prepareCreate: jest.fn((builder: (record: any) => void) => {
            const record: any = { id: `${table}-${(created[table]?.length ?? 0) + 1}` };
            builder(record);
            record.update = jest.fn(async (updater: (r: any) => void) => updater(record));
            (created[table] ??= []).push(record);
            return record;
          }),
        } as any;
      });
      return created;
    }

    const base = {
      activity: 'run' as const,
      distanceM: 5000,
      durationS: 1800,
      endedAt: 1_700_000_000_000,
      workoutName: 'Run',
    };

    beforeEach(() => {
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(70);
      writeWorkoutToHealthConnect.mockClear();
    });

    it('writes one completed cardio log and one exercise, and NO sets, in a single batch', async () => {
      const created = captureCreates();

      await CardioLogService.logCardioSession(base);

      expect(created.workout_logs).toHaveLength(1);
      expect(created.workout_log_exercises).toHaveLength(1);
      expect(created.workout_log_sets).toBeUndefined();
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledWith(
        created.workout_logs[0],
        created.workout_log_exercises[0]
      );
      expect(replanTrainingNotifications).toHaveBeenCalledTimes(1);
    });

    it('stamps the activity, the distance and a window that ends where it was told to', async () => {
      const created = captureCreates();

      await CardioLogService.logCardioSession(base);

      expect(created.workout_logs[0]).toMatchObject({
        type: 'cardio',
        activity: 'run',
        distanceM: 5000,
        completedAt: base.endedAt,
        startedAt: base.endedAt - 1800 * 1000,
        totalVolume: 0,
        workoutName: 'Run',
        timezone: expect.any(String),
      });
    });

    it('stamps the session start offset rather than the offset when it is backfilled', async () => {
      const created = captureCreates();
      const start = base.endedAt - base.durationS * 1000;
      const offset = jest.spyOn(Date.prototype, 'getTimezoneOffset').mockImplementation(function (
        this: Date
      ) {
        return this.getTime() === start ? -120 : -60;
      });
      try {
        await CardioLogService.logCardioSession(base);
        expect(created.workout_logs[0]).toMatchObject({ startedAt: start, timezone: '+02:00' });
      } finally {
        offset.mockRestore();
      }
    });

    it('stores the optional effort and refuses an unknown one before writing', async () => {
      let created = captureCreates();
      await CardioLogService.logCardioSession({ ...base, effort: 'hard' });
      expect(created.workout_logs[0].effort).toBe('hard');

      mockDatabase.write.mockClear();
      created = captureCreates();
      await expect(
        CardioLogService.logCardioSession({ ...base, effort: 'medium' as never })
      ).rejects.toThrow();
      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(created.workout_logs).toBeUndefined();
    });

    it('estimates calories from body mass, and lets a watch figure win', async () => {
      let created = captureCreates();
      await CardioLogService.logCardioSession(base);
      expect(created.workout_logs[0]).toMatchObject({
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });

      created = captureCreates();
      await CardioLogService.logCardioSession({ ...base, caloriesOverride: 450 });
      expect(created.workout_logs[0]).toMatchObject({
        caloriesBurned: 450,
        caloriesSource: 'override',
      });
      expect(created.workout_logs[0].caloriesEstimateWeightKg).toBeUndefined();
    });

    it('stores no calories at all when it cannot estimate them (no body weight yet)', async () => {
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(0);
      const created = captureCreates();

      await CardioLogService.logCardioSession(base);

      expect(created.workout_logs[0].caloriesBurned).toBeUndefined();
      expect(created.workout_logs[0]).toMatchObject({ caloriesSource: 'app_estimate' });
      expect(created.workout_logs[0].caloriesEstimateWeightKg).toBeUndefined();
    });

    it.each([
      [{ activity: 'walk' as const }, false, 'fx-Trail_Running_Walking'],
      [{ activity: 'run' as const }, false, 'fx-Trail_Running_Walking'],
      [{ activity: 'walk' as const }, true, 'fx-Walking_Treadmill'],
      [{ activity: 'run' as const }, true, 'fx-Running_Treadmill'],
    ])('points %p (treadmill: %p) at %s', async (override, treadmill, exerciseId) => {
      const created = captureCreates();

      await CardioLogService.logCardioSession({ ...base, ...override, treadmill });

      expect(created.workout_log_exercises[0].exerciseId).toBe(exerciseId);
    });

    it.each([
      ['no distance', { distanceM: 0 }],
      ['a negative distance', { distanceM: -5 }],
      ['no duration', { durationS: 0 }],
      ['more than a day', { durationS: 24 * 3600 + 1 }],
      ['an unknown activity', { activity: 'swim' as never }],
    ])('refuses %s before writing anything', async (_label, override) => {
      captureCreates();

      await expect(CardioLogService.logCardioSession({ ...base, ...override })).rejects.toThrow();

      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('hands the health write the activity and distance, and keeps its record id', async () => {
      const created = captureCreates();
      writeWorkoutToHealthConnect.mockResolvedValueOnce('hc-1');

      await CardioLogService.logCardioSession(base);

      expect(writeWorkoutToHealthConnect).toHaveBeenCalledWith(
        expect.objectContaining({ activity: 'run', distanceM: 5000, workoutType: 'cardio' })
      );
      expect(created.workout_logs[0].externalId).toBe('hc-1');
    });

    it('still returns the log when the health write fails', async () => {
      captureCreates();
      writeWorkoutToHealthConnect.mockRejectedValueOnce(new Error('no permission'));

      await expect(CardioLogService.logCardioSession(base)).resolves.toMatchObject({
        activity: 'run',
      });
    });

    it('skips the health write when exportToHealth is false', async () => {
      captureCreates();

      await CardioLogService.logCardioSession({ ...base, exportToHealth: false });

      expect(writeWorkoutToHealthConnect).not.toHaveBeenCalled();
    });

    it('passes manual override when exportToHealth is true', async () => {
      captureCreates();
      writeWorkoutToHealthConnect.mockResolvedValueOnce('hc-2');

      await CardioLogService.logCardioSession({ ...base, exportToHealth: true });

      expect(writeWorkoutToHealthConnect).toHaveBeenCalledWith(
        expect.objectContaining({ activity: 'run', distanceM: 5000, workoutType: 'cardio' }),
        { manual: true }
      );
    });

    it('logs another sport with effort, start time, optional distance and no sets', async () => {
      const created = captureCreates();
      const startedAt = base.endedAt - 90 * 60_000;

      await CardioLogService.logCardioSession({
        activity: 'padel',
        durationS: 5400,
        startedAt,
        workoutName: 'Pádel',
        effort: 'hard',
      });

      expect(created.workout_logs).toHaveLength(1);
      expect(created.workout_log_exercises).toBeUndefined();
      expect(created.workout_log_sets).toBeUndefined();
      expect(created.workout_logs[0]).toMatchObject({
        type: 'cardio',
        activity: 'padel',
        effort: 'hard',
        startedAt,
        completedAt: startedAt + 5400 * 1000,
        caloriesBurned: 772,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
        totalVolume: 0,
      });
      expect(created.workout_logs[0].distanceM).toBeUndefined();
      expect(writeWorkoutToHealthConnect).toHaveBeenCalledWith(
        expect.not.objectContaining({ activity: expect.anything() })
      );
    });

    it('logs a custom activity that draws a walk icon as a sport with effort, without requiring distance', async () => {
      const created = captureCreates();

      await CardioLogService.logCardioSession({
        activity: 'walk',
        durationS: 1800,
        startedAt: base.endedAt,
        workoutName: 'Paseo con el perro',
        effort: 'easy',
      });

      expect(created.workout_logs[0]).toMatchObject({
        activity: 'walk',
        workoutName: 'Paseo con el perro',
        effort: 'easy',
        caloriesBurned: 66,
      });
      expect(created.workout_log_exercises).toBeUndefined();
    });

    it('keeps an optional distance for another sport and uses a manual calorie value', async () => {
      const created = captureCreates();

      await CardioLogService.logCardioSession({
        activity: 'swimming',
        durationS: 1800,
        startedAt: base.endedAt,
        workoutName: 'Natación',
        effort: 'easy',
        distanceM: 1200,
        caloriesOverride: 310,
      });

      expect(created.workout_logs[0]).toMatchObject({
        activity: 'swimming',
        distanceM: 1200,
        caloriesBurned: 310,
      });
    });

    it('refuses an invalid distance or effort for another sport before writing', async () => {
      captureCreates();

      await expect(
        CardioLogService.logCardioSession({
          activity: 'padel',
          durationS: 1800,
          startedAt: base.endedAt,
          workoutName: 'Pádel',
          effort: 'medium' as never,
        })
      ).rejects.toThrow();
      await expect(
        CardioLogService.logCardioSession({
          activity: 'padel',
          durationS: 1800,
          startedAt: base.endedAt,
          workoutName: 'Pádel',
          effort: 'normal',
          distanceM: -10,
        })
      ).rejects.toThrow();
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });

  describe('updateCardioSession', () => {
    const { UserMetricService } = jest.requireMock('../UserMetricService') as {
      UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
    };

    function editableLog(overrides: Record<string, unknown> = {}) {
      const log: Record<string, any> = {
        id: 'log-1',
        activity: 'padel',
        workoutName: 'Pádel',
        effort: 'normal',
        distanceM: undefined,
        startedAt: 1_700_000_000_000,
        completedAt: 1_700_000_001_800_000,
        deletedAt: null,
        update: jest.fn(async (updater: (record: any) => void) => updater(log)),
        ...overrides,
      };
      mockDatabase.get.mockReturnValue(
        collection({ find: jest.fn().mockResolvedValue(log) }) as any
      );
      return log;
    }

    beforeEach(() => {
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(70);
    });

    it('edits the duration, start, effort, distance and estimated calories of a cardio log', async () => {
      const log = editableLog();
      const startedAt = 1_700_000_100_000;

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 3600,
        startedAt,
        effort: 'hard',
        distanceM: 4000,
      });

      expect(log).toMatchObject({
        distanceM: 4000,
        effort: 'hard',
        startedAt,
        completedAt: startedAt + 3600 * 1000,
        caloriesBurned: 515,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(replanTrainingNotifications).toHaveBeenCalledTimes(1);
    });

    it('updates the saved estimate weight and gross calories when editing a past-day run without an override', async () => {
      const log = editableLog({
        activity: 'run',
        effort: undefined,
        distanceM: 5000,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      const startedAt = new Date(2026, 0, 1, 10, 0, 0).getTime();
      const { UserMetricService } = jest.requireMock('../UserMetricService') as {
        UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
      };
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(80);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 1800,
        startedAt,
        distanceM: 5000,
      });

      expect(log).toMatchObject({
        caloriesBurned: 442,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      });
    });

    it('edits a walk with a required distance and a manual calorie value', async () => {
      const log = editableLog({ activity: 'walk', distanceM: 3000 });

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 1800,
        startedAt: 1_700_000_100_000,
        distanceM: 5000,
        caloriesOverride: 410,
      });

      expect(log).toMatchObject({
        distanceM: 5000,
        caloriesBurned: 410,
        caloriesSource: 'override',
      });
      expect(log.caloriesEstimateWeightKg).toBeUndefined();
    });

    it('refuses an invalid walk without distance before writing', async () => {
      editableLog({ activity: 'walk', effort: undefined });

      await expect(
        CardioLogService.updateCardioSession('log-1', {
          durationS: 1800,
          startedAt: 1_700_000_100_000,
          distanceM: 0,
        })
      ).rejects.toThrow();
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('preserves saved app-estimate facts on an unchanged run edit with a new same-day weight and stays net in the target', async () => {
      const startedAt = new Date(2026, 0, 2, 8, 0, 0).getTime();
      const log = editableLog({
        activity: 'run',
        effort: undefined,
        distanceM: 5000,
        startedAt,
        completedAt: startedAt + 1800 * 1000,
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(80);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 1800,
        startedAt,
        distanceM: 5000,
        effort: null,
      });

      expect(log).toMatchObject({
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      expect(
        activityLogContribution({
          id: log.id,
          name: log.workoutName,
          startedAt: log.startedAt,
          completedAt: log.completedAt,
          activity: log.activity,
          effort: log.effort,
          caloriesBurned: log.caloriesBurned,
          caloriesSource: log.caloriesSource,
          caloriesEstimateWeightKg: log.caloriesEstimateWeightKg,
          distanceM: log.distanceM,
        })?.calories
      ).toBe(350);
    });

    it('preserves saved app-estimate facts on an unchanged sport edit with a new weight', async () => {
      const startedAt = new Date(2026, 0, 2, 8, 0, 0).getTime();
      const log = editableLog({
        activity: 'padel',
        effort: 'hard',
        distanceM: undefined,
        startedAt,
        completedAt: startedAt + 5400 * 1000,
        caloriesBurned: 620,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(80);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 5400,
        startedAt,
        effort: 'hard',
      });

      expect(log).toMatchObject({
        caloriesBurned: 620,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
    });

    it('preserves saved app-estimate facts on an unchanged past-day run edit and stays net in the target', async () => {
      const startedAt = new Date(2026, 0, 1, 8, 0, 0).getTime();
      const log = editableLog({
        activity: 'run',
        effort: undefined,
        distanceM: 5000,
        startedAt,
        completedAt: startedAt + 1800 * 1000,
        caloriesBurned: 442,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      });
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(70);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 1800,
        startedAt,
        distanceM: 5000,
        effort: null,
      });

      expect(log).toMatchObject({
        caloriesBurned: 442,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      });
      expect(
        activityLogContribution({
          id: log.id,
          name: log.workoutName,
          startedAt: log.startedAt,
          completedAt: log.completedAt,
          activity: log.activity,
          effort: log.effort,
          caloriesBurned: log.caloriesBurned,
          caloriesSource: log.caloriesSource,
          caloriesEstimateWeightKg: log.caloriesEstimateWeightKg,
          distanceM: log.distanceM,
        })?.calories
      ).toBe(400);
    });

    it('recalculates a real distance edit as an app estimate without converting it to manual', async () => {
      const startedAt = new Date(2026, 0, 2, 8, 0, 0).getTime();
      const log = editableLog({
        activity: 'run',
        effort: undefined,
        distanceM: 5000,
        startedAt,
        completedAt: startedAt + 1800 * 1000,
        caloriesBurned: 387,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(80);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 1800,
        startedAt,
        distanceM: 6000,
        effort: null,
      });

      expect(log).toMatchObject({
        caloriesBurned: 522,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      });
    });

    it('recalculates a real sport effort edit as an app estimate without converting it to manual', async () => {
      const startedAt = new Date(2026, 0, 2, 8, 0, 0).getTime();
      const log = editableLog({
        activity: 'padel',
        effort: 'normal',
        distanceM: undefined,
        startedAt,
        completedAt: startedAt + 5400 * 1000,
        caloriesBurned: 551,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 70,
      });
      UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(80);

      await CardioLogService.updateCardioSession('log-1', {
        durationS: 5400,
        startedAt,
        effort: 'hard',
      });

      expect(log).toMatchObject({
        caloriesBurned: 882,
        caloriesSource: 'app_estimate',
        caloriesEstimateWeightKg: 80,
      });
    });
  });
});
