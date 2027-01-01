import './workoutAnalyticsMocks';

import { database } from '@/database/database-instance';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { calculateEstimated1RMForSet } from '@/utils/workoutCalculator';
import { createMockExercise } from './helpers';
import { BODY_WEIGHT_KG, vol, buildFixture, installFixture } from './workoutAnalyticsFixture';

describe('WorkoutAnalytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    installFixture({});
  });

  describe('tracking types', () => {
    it('does not mark the first time a bodyweight weighted exercise is done as a record', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'back',
            trackingType: 'bodyweight_weighted',
          }),
        ],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 10, reps: 8 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toEqual([]);
    });

    it('shows the typed added weight for bodyweight weighted records instead of the effective load', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'back',
            trackingType: 'bodyweight_weighted',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 10, reps: 8 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 5, reps: 8 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('weight');
      expect(records[0].newRecord.weight).toBe(10);
      expect(records[0].previousBest.weight).toBe(5);
      expect(records[0].newRecord.volume).toBeCloseTo(90 * 8, 5);
    });

    it('shows the typed help for assisted records and treats less help as progress', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'chest',
            trackingType: 'bodyweight_assisted',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 20, reps: 8 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 30, reps: 8 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('least_help');
      expect(records[0].newRecord.weight).toBe(20);
      expect(records[0].previousBest.weight).toBe(30);
    });

    it('compares assisted typed help without a known body weight', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'chest',
            trackingType: 'bodyweight_assisted',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 20, reps: 8 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 30, reps: 8 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        0
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('least_help');
      expect(records[0].newRecord.weight).toBe(20);
      expect(records[0].previousBest.weight).toBe(30);
    });

    it('reports the typed weight in progressive overload data without exposing effective load', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'back',
            trackingType: 'bodyweight_weighted',
          }),
        ],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 10, reps: 8 }],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const points = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(points).toHaveLength(1);
      expect(points[0].weight).toBe(10);
      expect(points[0].estimated1RM).toBeGreaterThan(10);
    });

    it('records a longer time for a duration exercise', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'core',
            trackingType: 'duration',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 0, reps: 0, durationS: 60 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 0, reps: 0, durationS: 45 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('duration');
      expect(records[0].newRecord.durationS).toBe(60);
      expect(records[0].previousBest.durationS).toBe(45);
    });

    it('records a longer distance for a distance exercise', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'cardio',
            muscleGroup: 'legs',
            trackingType: 'distance_duration',
          }),
        ],
        sets: [
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 0,
            reps: 0,
            distanceM: 5000,
            durationS: 1800,
          },
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-2',
            weight: 0,
            reps: 0,
            distanceM: 4000,
            durationS: 2000,
          },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('distance');
      expect(records[0].newRecord.distanceM).toBe(5000);
    });

    it('counts one record per record set in the same workout', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            muscleGroup: 'chest',
            trackingType: 'weight_reps',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 105, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 95, reps: 5 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(2);
      expect(records[0].newRecord.weight).toBe(100);
      expect(records[0].previousBest.weight).toBe(95);
      expect(records[1].newRecord.weight).toBe(105);
      expect(records[1].previousBest.weight).toBe(100);
    });

    it('does not read old reps as seconds for a retyped exercise', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'core',
            trackingType: 'duration',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 0, reps: 0, durationS: 50 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 0, reps: 100 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toEqual([]);
    });

    it('counts an old set of a retyped exercise as v8 weight x reps', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            equipmentType: 'bodyweight',
            muscleGroup: 'core',
            trackingType: 'duration',
          }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 0, reps: 60 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 0, reps: 40 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(
        fixture.workout_logs[0] as any,
        80
      );

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('reps');
      expect(records[0].newRecord.reps).toBe(60);
      expect(records[0].previousBest.reps).toBe(40);
      expect(records[0].trackingType).toBeNull();
    });
  });

  describe('calculateMuscleGroupVolume', () => {
    it('should calculate volume per muscle group correctly', async () => {
      const fixture = buildFixture({
        exercises: [createMockExercise({ id: 'ex-1', muscleGroup: 'chest' })],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([
        fixture.workout_logs[0] as any,
      ]);

      expect(result).toHaveLength(1);
      expect(result[0].muscleGroup).toBe('chest');
      expect(result[0].totalVolume).toBe(vol(100, 10));
      expect(result[0].exerciseCount).toBe(1);
    });

    it('excludes skipped sets from muscle-group volume', async () => {
      const fixture = buildFixture({
        exercises: [createMockExercise({ id: 'ex-1', muscleGroup: 'chest' })],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 200,
            reps: 10,
            difficultyLevel: 0,
            completionStatus: 'skipped',
          },
        ],
        workouts: [{ id: 'workout-1', startedAt: Date.now(), completedAt: Date.now() }],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([
        fixture.workout_logs[0] as any,
      ]);

      expect(result[0].totalVolume).toBe(vol(100, 10));
    });

    it('should count unique exercises per muscle group', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({ id: 'ex-1', muscleGroup: 'chest' }),
          createMockExercise({ id: 'ex-2', muscleGroup: 'chest' }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-2', workoutLogId: 'workout-1', weight: 80, reps: 12 },
        ],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([
        fixture.workout_logs[0] as any,
      ]);

      expect(result[0].exerciseCount).toBe(2);
      expect(result[0].totalVolume).toBeCloseTo(vol(100, 10) + vol(80, 12), 5);
    });

    it('should filter by timeframe when provided', async () => {
      const fixture = buildFixture({
        exercises: [createMockExercise({ id: 'ex-1', muscleGroup: 'chest' })],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 105, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 5000 },
          { id: 'workout-2', startedAt: Date.now() - 1000 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume(
        [fixture.workout_logs[0] as any, fixture.workout_logs[1] as any],
        { endDate: Date.now(), startDate: Date.now() - 2000 }
      );

      expect(result[0].totalVolume).toBe(vol(105, 10));
    });

    it('looks every exercise up in one query instead of one find per set', async () => {
      const fixture = buildFixture({
        exercises: [
          createMockExercise({ id: 'ex-1', muscleGroup: 'chest' }),
          createMockExercise({ id: 'ex-2', muscleGroup: 'back' }),
        ],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 8 },
          { exerciseId: 'ex-2', workoutLogId: 'workout-2', weight: 80, reps: 12 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() },
        ],
      });
      installFixture(fixture);
      const exercisesFind = jest.fn();
      const exercisesQuery = jest.fn(() => ({
        fetch: jest.fn().mockResolvedValue(fixture.exercises),
      }));
      const base = (database.get as jest.Mock).getMockImplementation()!;
      (database.get as jest.Mock).mockImplementation((table: string) =>
        table === 'exercises' ? { find: exercisesFind, query: exercisesQuery } : base(table)
      );

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume(
        fixture.workout_logs as any[]
      );

      expect(exercisesFind).not.toHaveBeenCalled();
      expect(exercisesQuery).toHaveBeenCalledTimes(1);
      expect(result.map((r) => r.muscleGroup).sort()).toEqual(['back', 'chest']);
    });

    it('should handle exercise not found gracefully', async () => {
      const fixture = buildFixture({
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([
        fixture.workout_logs[0] as any,
      ]);

      expect(result).toEqual([]);
    });

    it('should return empty array when no workouts', async () => {
      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([]);

      expect(result).toEqual([]);
    });

    it('should group sets correctly across workouts', async () => {
      const fixture = buildFixture({
        exercises: [createMockExercise({ id: 'ex-1', muscleGroup: 'chest' })],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 105, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.calculateMuscleGroupVolume([
        fixture.workout_logs[0] as any,
        fixture.workout_logs[1] as any,
      ]);

      expect(result[0].totalVolume).toBeCloseTo(vol(100, 10) + vol(105, 10), 5);
      expect(result[0].exerciseCount).toBe(1);
    });
  });

  describe('skipped-set exclusions in exercise metrics', () => {
    const benchPress = createMockExercise({ id: 'ex-1', name: 'Bench Press' });

    it('does not accept a skipped single as a performed 1RM', async () => {
      const now = Date.now();
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 200,
            reps: 1,
            difficultyLevel: 0,
            completionStatus: 'skipped',
          },
        ],
        workouts: [{ id: 'workout-1', startedAt: now - 1000, completedAt: now - 500 }],
      });
      installFixture(fixture);

      await expect(
        WorkoutAnalytics.getPerformed1RMDate('ex-1', 150, now - 2000)
      ).resolves.toBeNull();
    });

    it('uses the first logged set, not an earlier skipped set, for recent 1RM averages', async () => {
      const now = Date.now();
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 200,
            reps: 10,
            difficultyLevel: 0,
            completionStatus: 'skipped',
          },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 5 },
        ],
        workouts: [{ id: 'workout-1', startedAt: now - 1000, completedAt: now - 500 }],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getRecentFirstSetAverage1RM('ex-1', 2);

      expect(result).toEqual({
        average1RM: calculateEstimated1RMForSet(100, 5, 0, 'barbell', BODY_WEIGHT_KG),
        setCount: 1,
      });
    });

    it('does not count a workout toward frequency when that exercise was entirely skipped', async () => {
      const now = Date.now();
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-logged', weight: 100, reps: 5 },
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-skipped',
            weight: 100,
            reps: 5,
            difficultyLevel: 0,
            completionStatus: 'skipped',
          },
        ],
        workouts: [
          { id: 'workout-logged', startedAt: now - 1000, completedAt: now - 500 },
          { id: 'workout-skipped', startedAt: now - 2000, completedAt: now - 1500 },
        ],
      });
      installFixture(fixture);

      await expect(WorkoutAnalytics.getAverageFrequencyPerWeek('ex-1', 1)).resolves.toEqual({
        value: 1,
        unit: 'perWeek',
      });
    });
  });

  describe('1RM goal date respects tracking types and effective load', () => {
    const bodyWeight = jest.mocked(UserMetricService.getUserBodyWeightKgForVolume);
    const now = Date.now();
    const since = now - 2000;
    const startedAt = now - 1000;

    afterEach(() => {
      bodyWeight.mockResolvedValue(0);
    });

    const dateFor = async (
      trackingType: string | undefined,
      set: { weight: number; reps: number; durationS?: number; distanceM?: number },
      targetWeight: number,
      bodyWeightKg = 0
    ) => {
      bodyWeight.mockResolvedValue(bodyWeightKg);
      const fixture = buildFixture({
        exercises: [
          createMockExercise({
            id: 'ex-1',
            ...(trackingType ? { trackingType } : {}),
          }),
        ],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', ...set }],
        workouts: [{ id: 'workout-1', startedAt, completedAt: now - 500 }],
      });
      installFixture(fixture);
      return WorkoutAnalytics.getPerformed1RMDate('ex-1', targetWeight, since);
    };

    it('skips time and distance sets even when their raw weight and reps match', async () => {
      await expect(
        dateFor('duration', { weight: 200, reps: 1, durationS: 60 }, 150)
      ).resolves.toBeNull();
      await expect(
        dateFor('distance_duration', { weight: 200, reps: 1, durationS: 60, distanceM: 1000 }, 150)
      ).resolves.toBeNull();
    });

    it('uses the body weight plus added weight for weighted bodyweight sets', async () => {
      await expect(dateFor('bodyweight_weighted', { weight: 10, reps: 1 }, 85, 80)).resolves.toBe(
        startedAt
      );
      await expect(
        dateFor('bodyweight_weighted', { weight: 10, reps: 1 }, 95, 80)
      ).resolves.toBeNull();
    });

    it('uses the body weight minus help for assisted sets so heavy help does not count', async () => {
      await expect(
        dateFor('bodyweight_assisted', { weight: 60, reps: 1 }, 50, 80)
      ).resolves.toBeNull();
      await expect(dateFor('bodyweight_assisted', { weight: 30, reps: 1 }, 50, 80)).resolves.toBe(
        startedAt
      );
    });

    it('compares explicit weight and reps sets and reps-only body weight', async () => {
      await expect(dateFor('weight_reps', { weight: 100, reps: 1 }, 100)).resolves.toBe(startedAt);
      await expect(dateFor('reps_only', { weight: 0, reps: 1 }, 80, 80)).resolves.toBe(startedAt);
    });

    it('keeps the v8 raw weight result for null exercises', async () => {
      await expect(dateFor(undefined, { weight: 20, reps: 1 }, 100, 80)).resolves.toBeNull();
      await expect(dateFor(undefined, { weight: 150, reps: 1 }, 100, 80)).resolves.toBe(startedAt);
    });
  });
});
