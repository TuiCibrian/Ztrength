import './weeklyProgressionMocks';

import { database } from '@/database/database-instance';
import { WorkoutService } from '@/database/services/WorkoutService';
import { getRollingWeeklyWorkoutRange } from '@/utils/weeklyWorkoutProgress';

import { useWeeklyProgressionDatabase } from './weeklyProgressionHarness';

useWeeklyProgressionDatabase();

const HOUR = 60 * 60 * 1000;

async function addLog(options: {
  id: string;
  startedAt: number;
  completedAt?: number | null;
  type?: string | null;
  activity?: string | null;
  deletedAt?: number | null;
}) {
  await database.write(async () => {
    await database.get('workout_logs').create((record) => {
      Object.assign(record._raw, {
        id: options.id,
        workout_name: 'Session',
        started_at: options.startedAt,
        completed_at:
          options.completedAt === undefined ? options.startedAt + HOUR : options.completedAt,
        timezone: '+00:00',
        type: options.type === undefined ? 'strength' : options.type,
        activity: options.activity === undefined ? null : options.activity,
        deleted_at: options.deletedAt ?? null,
        created_at: options.startedAt,
        updated_at: options.startedAt,
        exhaustion_level: 0,
        workout_score: 0,
      });
    });
  });
}

describe('completed workout counts are strength only', () => {
  it('counts only finished, live strength workouts all-time and in the rolling week', async () => {
    const range = getRollingWeeklyWorkoutRange(new Date());
    const inWeek = range.startDate + 12 * HOUR;
    const beforeWeek = range.startDate - 24 * HOUR;

    await addLog({ id: 'old-strength', startedAt: beforeWeek });
    await addLog({ id: 'week-strength', startedAt: inWeek });
    await addLog({
      id: 'week-cardio',
      startedAt: inWeek + HOUR,
      type: 'cardio',
      activity: 'walk',
    });
    await addLog({
      id: 'week-legacy-cardio',
      startedAt: inWeek + 2 * HOUR,
      type: null,
      activity: 'padel',
    });
    await addLog({
      id: 'week-legacy-strength',
      startedAt: inWeek + 3 * HOUR,
      type: null,
      activity: null,
    });
    await addLog({ id: 'incomplete', startedAt: inWeek + 4 * HOUR, completedAt: null });
    await addLog({
      id: 'deleted',
      startedAt: inWeek + 5 * HOUR,
      deletedAt: inWeek + 6 * HOUR,
    });

    expect(await WorkoutService.getCompletedWorkoutCount()).toBe(3);
    expect(await WorkoutService.getRollingWeeklyCompletedWorkoutCount()).toBe(2);
    expect(
      await WorkoutService.getCompletedWorkoutCount({
        startDate: range.startDate,
        endDate: range.endDate,
      })
    ).toBe(2);
  });

  it('gives no weekly sessions for a cardio-only week and keeps earlier strength in the all-time count', async () => {
    const range = getRollingWeeklyWorkoutRange(new Date());
    const inWeek = range.startDate + 12 * HOUR;
    const beforeWeek = range.startDate - 24 * HOUR;

    await addLog({ id: 'old-strength', startedAt: beforeWeek });
    await addLog({
      id: 'week-cardio',
      startedAt: inWeek,
      type: 'cardio',
      activity: 'walk',
    });
    await addLog({
      id: 'week-legacy-cardio',
      startedAt: inWeek + HOUR,
      type: null,
      activity: 'run',
    });

    expect(await WorkoutService.getRollingWeeklyCompletedWorkoutCount()).toBe(0);
    expect(await WorkoutService.getCompletedWorkoutCount()).toBe(1);
  });

  it('keeps cardio in the generic workout history so it stays openable', async () => {
    const range = getRollingWeeklyWorkoutRange(new Date());
    const inWeek = range.startDate + 12 * HOUR;

    await addLog({ id: 'week-strength', startedAt: inWeek });
    await addLog({
      id: 'week-cardio',
      startedAt: inWeek + HOUR,
      type: 'cardio',
      activity: 'walk',
    });

    const history = await WorkoutService.getWorkoutHistory();
    expect(history.map((row) => row.id).sort()).toEqual(['week-cardio', 'week-strength']);
  });
});
