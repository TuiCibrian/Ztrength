import { database } from '@/database/database-instance';
import { fetchByIds } from '@/database/queryByIds';
import { loadWorkoutEnergyProfile } from '@/database/services/workoutEnergyProfile';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';

import { createMockWorkoutLog, createMockWorkoutLogSet } from './helpers';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => value),
  },
}));
jest.mock('../../index', () => require('../../database-instance'));
jest.mock('../../database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn(), fetchMapByIds: jest.fn() }));
jest.mock('@/database/services/workoutEnergyProfile', () => ({
  loadWorkoutEnergyProfile: jest.fn(),
}));
jest.mock('../WorkoutAnalytics', () => ({ WorkoutAnalytics: {} }));
jest.mock('@/utils/activeWorkoutStorage', () => ({}));
jest.mock('../UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn() },
}));
jest.mock('@/services/healthConnectWorkout', () => ({ writeWorkoutToHealthConnect: jest.fn() }));
jest.mock('@/database/services/ExerciseUserSettingsService', () => ({
  ExerciseUserSettingsService: {
    getCountBothExerciseIds: jest.fn(async () => new Set<string>()),
  },
}));

const find = jest.fn();
const fetchByIdsMock = fetchByIds as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  (database.get as jest.Mock).mockReturnValue({ find });
});

describe('WorkoutService.getExerciseVolumeHistory', () => {
  const exercise = { id: 'ex-1', equipmentType: 'barbell' };
  const logA = createMockWorkoutLog({ id: 'log-a', startedAt: 100, completedAt: 150 });
  const logB = createMockWorkoutLog({ id: 'log-b', startedAt: 200, completedAt: 250 });
  const logExercises = [
    { id: 'le-a', workoutLogId: 'log-a' },
    { id: 'le-b', workoutLogId: 'log-b' },
  ];

  it('is empty for a workout that was not started from a template', async () => {
    find.mockResolvedValue(createMockWorkoutLog({ id: 'log-a', templateId: undefined }));
    const byTemplate = jest.spyOn(WorkoutService, 'getWorkoutLogsByTemplate');

    expect(await WorkoutService.getExerciseVolumeHistory('log-a', 'ex-1')).toEqual([]);
    expect(byTemplate).not.toHaveBeenCalled();
  });

  it('looks at the last sessions of the template up to and including this one', async () => {
    find.mockResolvedValue(
      createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 })
    );
    const byTemplate = jest.spyOn(WorkoutService, 'getWorkoutLogsByTemplate').mockResolvedValue([]);
    fetchByIdsMock.mockResolvedValue([]);

    await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1', 7);

    expect(byTemplate).toHaveBeenCalledWith('tpl-1', {
      timeframe: { startDate: 0, endDate: 200 },
      limit: 7,
    });
  });

  it('counts only performed working sets of the exercise, per session', async () => {
    find.mockImplementation(async (id: string) =>
      id === 'ex-1'
        ? exercise
        : createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 })
    );
    jest.spyOn(WorkoutService, 'getWorkoutLogsByTemplate').mockResolvedValue([logB, logA]);
    (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(80);
    const working = (id: string, logExerciseId: string, weight: number) =>
      createMockWorkoutLogSet({ id, logExerciseId, weight, reps: 5, repsInReserve: 0 });
    const setsA = [working('a1', 'le-a', 100), working('a2', 'le-a', 100)];
    const setsB = [
      working('b1', 'le-b', 110),
      createMockWorkoutLogSet({
        id: 'b-warm',
        logExerciseId: 'le-b',
        weight: 40,
        setType: 'warmup',
      }),
      createMockWorkoutLogSet({ id: 'b-plan', logExerciseId: 'le-b', completionStatus: 'planned' }),
    ];
    fetchByIdsMock.mockResolvedValueOnce(logExercises).mockResolvedValueOnce([...setsA, ...setsB]);

    const history = await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1');

    expect(history).toEqual([
      { id: 'log-b', date: 200, volume: 110 * 5 },
      { id: 'log-a', date: 100, volume: 100 * 5 + 100 * 5 },
    ]);
  });

  it('shows 1395 kg for 90x10 and 82.5x6, including drop and failure sets, without rewriting stored total_volume', async () => {
    const storedLog = createMockWorkoutLog({
      id: 'log-b',
      templateId: 'tpl-1',
      startedAt: 200,
      totalVolume: 211.8,
    });
    find.mockImplementation(async (id: string) =>
      id === 'ex-1' ? { ...exercise, trackingType: 'weight_reps' } : storedLog
    );
    jest.spyOn(WorkoutService, 'getWorkoutLogsByTemplate').mockResolvedValue([storedLog]);
    (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(80);
    fetchByIdsMock
      .mockResolvedValueOnce([{ id: 'le-b', workoutLogId: 'log-b', exerciseId: 'ex-1' }])
      .mockResolvedValueOnce([
        createMockWorkoutLogSet({ id: 's1', logExerciseId: 'le-b', weight: 90, reps: 10 }),
        createMockWorkoutLogSet({ id: 's2', logExerciseId: 'le-b', weight: 82.5, reps: 6 }),
        createMockWorkoutLogSet({
          id: 'w',
          logExerciseId: 'le-b',
          weight: 40,
          reps: 10,
          setType: 'warmup',
        }),
        createMockWorkoutLogSet({
          id: 'd',
          logExerciseId: 'le-b',
          weight: 60,
          reps: 8,
          setType: 'drop_set',
        }),
        createMockWorkoutLogSet({
          id: 'f',
          logExerciseId: 'le-b',
          weight: 80,
          reps: 5,
          setType: 'failure',
        }),
      ]);

    const history = await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1');

    expect(history).toEqual([
      { id: 'log-b', date: 200, volume: 90 * 10 + 82.5 * 6 + 60 * 8 + 80 * 5 },
    ]);
    expect(storedLog.totalVolume).toBe(211.8);
  });

  it.each([
    ['bodyweight_weighted', 'bodyweight', 10, 8, 80, (80 + 10) * 8],
    ['bodyweight_assisted', 'bodyweight', 20, 10, 80, (80 - 20) * 10],
    ['reps_only', 'bodyweight', 0, 10, 80, 80 * 10],
  ] as const)(
    'uses the shown load for %s',
    async (trackingType, equipmentType, weight, reps, bodyWeightKg, expected) => {
      find.mockImplementation(async (id: string) =>
        id === 'ex-1'
          ? { id: 'ex-1', equipmentType, trackingType }
          : createMockWorkoutLog({
              id: 'log-b',
              templateId: 'tpl-1',
              startedAt: 200,
              totalVolume: 99,
            })
      );
      jest
        .spyOn(WorkoutService, 'getWorkoutLogsByTemplate')
        .mockResolvedValue([
          createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 }),
        ]);
      (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(bodyWeightKg);
      fetchByIdsMock
        .mockResolvedValueOnce([{ id: 'le-b', workoutLogId: 'log-b', exerciseId: 'ex-1' }])
        .mockResolvedValueOnce([
          createMockWorkoutLogSet({
            id: 's1',
            logExerciseId: 'le-b',
            weight,
            reps,
          }),
        ]);

      const history = await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1');

      expect(history).toEqual([{ id: 'log-b', date: 200, volume: expected }]);
    }
  );

  it('counts legacy sets as weight times reps and gives time and distance sets no volume', async () => {
    const runHistory = async (
      exerciseRow: Record<string, unknown>,
      set: Record<string, unknown>
    ) => {
      jest.restoreAllMocks();
      find.mockImplementation(async (id: string) =>
        id === 'ex-1'
          ? { id: 'ex-1', ...exerciseRow }
          : createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 })
      );
      jest
        .spyOn(WorkoutService, 'getWorkoutLogsByTemplate')
        .mockResolvedValue([
          createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 }),
        ]);
      (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(80);
      fetchByIdsMock
        .mockResolvedValueOnce([{ id: 'le-b', workoutLogId: 'log-b', exerciseId: 'ex-1' }])
        .mockResolvedValueOnce([
          createMockWorkoutLogSet({ id: 's1', logExerciseId: 'le-b', ...set }),
        ]);

      return (await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1'))[0]?.volume;
    };

    expect(
      await runHistory({ equipmentType: 'barbell', trackingType: null }, { weight: 100, reps: 10 })
    ).toBe(100 * 10);
    expect(
      await runHistory(
        { equipmentType: 'bodyweight', trackingType: 'duration' },
        { weight: 40, reps: 10, durationS: 60 }
      )
    ).toBe(0);
    expect(
      await runHistory(
        { equipmentType: 'cardio', trackingType: 'distance_duration' },
        { weight: 40, reps: 10, durationS: 300, distanceM: 1000 }
      )
    ).toBe(0);
  });

  it('leaves out sessions where the exercise has no performed working set', async () => {
    find.mockImplementation(async (id: string) =>
      id === 'ex-1'
        ? exercise
        : createMockWorkoutLog({ id: 'log-b', templateId: 'tpl-1', startedAt: 200 })
    );
    jest.spyOn(WorkoutService, 'getWorkoutLogsByTemplate').mockResolvedValue([logB, logA]);
    (UserMetricService.getUserBodyWeightKgForVolume as jest.Mock).mockResolvedValue(0);
    fetchByIdsMock
      .mockResolvedValueOnce(logExercises)
      .mockResolvedValueOnce([createMockWorkoutLogSet({ id: 'a1', logExerciseId: 'le-a' })]);

    const history = await WorkoutService.getExerciseVolumeHistory('log-b', 'ex-1');

    expect(history.map((entry) => entry.id)).toEqual(['log-a']);
  });
});

describe('WorkoutService.estimateWorkoutKcal', () => {
  const profile = { weightKg: 80, heightCm: 180, gender: 'male' as const };

  it('is 0 without a body to estimate for, and reads nothing else', async () => {
    (loadWorkoutEnergyProfile as jest.Mock).mockResolvedValue(null);
    const details = jest.spyOn(WorkoutService, 'getWorkoutWithDetails');

    expect(await WorkoutService.estimateWorkoutKcal('log-a')).toBe(0);
    expect(details).not.toHaveBeenCalled();
  });

  it('uses a profile it is given instead of loading one', async () => {
    jest.spyOn(WorkoutService, 'getWorkoutWithDetails').mockResolvedValue({
      sets: [],
      exercises: [],
    } as never);

    expect(await WorkoutService.estimateWorkoutKcal('log-a', profile)).toBe(0);
    expect(loadWorkoutEnergyProfile).not.toHaveBeenCalled();
  });
});
