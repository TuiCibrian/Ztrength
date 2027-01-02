import './weeklyProgressionMocks';

import { database } from '@/database/database-instance';
import { WorkoutService } from '@/database/services/WorkoutService';

import { useWeeklyProgressionDatabase } from './weeklyProgressionHarness';

useWeeklyProgressionDatabase();

const HOUR = 60 * 60 * 1000;
const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute, 0, 0).getTime();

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
        timezone: null,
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

const TODAY = at(2026, 12, 28, 8, 0);

describe('completed workout counts are strength only', () => {
  it('counts finished, live strength workouts of this local week by their start day', async () => {
    await addLog({ id: 'old-strength', startedAt: at(2026, 12, 27, 10) });
    await addLog({ id: 'week-strength', startedAt: at(2026, 12, 28, 7) });
    await addLog({
      id: 'week-cardio',
      startedAt: at(2026, 12, 28, 8),
      type: 'cardio',
      activity: 'walk',
    });
    await addLog({
      id: 'week-legacy-cardio',
      startedAt: at(2026, 12, 28, 9),
      type: null,
      activity: 'padel',
    });
    await addLog({
      id: 'week-legacy-strength',
      startedAt: at(2026, 12, 28, 10),
      type: null,
      activity: null,
    });
    await addLog({ id: 'incomplete', startedAt: at(2026, 12, 28, 11), completedAt: null });
    await addLog({
      id: 'deleted',
      startedAt: at(2026, 12, 28, 12),
      deletedAt: at(2026, 12, 28, 13),
    });

    expect(await WorkoutService.getCompletedWorkoutCount()).toBe(3);
    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 1)).toBe(2);
    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 0)).toBe(3);
    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 6)).toBe(3);
  });

  it('keeps a workout across midnight in the week of its local start day', async () => {
    await addLog({
      id: 'across-midnight',
      startedAt: at(2026, 12, 27, 23, 30),
      completedAt: at(2026, 12, 28, 0, 30),
    });
    await addLog({ id: 'monday-morning', startedAt: at(2026, 12, 28, 7) });

    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 1)).toBe(1);
    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 0)).toBe(2);
  });

  it('gives no weekly sessions for a cardio-only week and keeps earlier strength in the all-time count', async () => {
    await addLog({ id: 'old-strength', startedAt: at(2026, 12, 20, 12) });
    await addLog({
      id: 'week-cardio',
      startedAt: at(2026, 12, 28, 12),
      type: 'cardio',
      activity: 'walk',
    });
    await addLog({
      id: 'week-legacy-cardio',
      startedAt: at(2026, 12, 29, 12),
      type: null,
      activity: 'run',
    });

    expect(await WorkoutService.getWeeklyStrengthWorkoutCount(TODAY, 1)).toBe(0);
    expect(await WorkoutService.getCompletedWorkoutCount()).toBe(1);
  });

  it('keeps cardio in the generic workout history so it stays openable', async () => {
    await addLog({ id: 'week-strength', startedAt: at(2026, 12, 28, 12) });
    await addLog({
      id: 'week-cardio',
      startedAt: at(2026, 12, 29, 12),
      type: 'cardio',
      activity: 'walk',
    });

    const history = await WorkoutService.getWorkoutHistory();
    expect(history.map((row) => row.id).sort()).toEqual(['week-cardio', 'week-strength']);
  });
});
