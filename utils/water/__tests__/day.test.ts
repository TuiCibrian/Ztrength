import {
  finishedWorkouts,
  isWithinWorkout,
  summarizeWaterDay,
  totalWorkoutDurationMs,
} from '@/utils/water/day';
import { formatWaterLogTime, logMomentForDay } from '@/utils/water/logTime';
import { weekDaysFromMonday, weekElapsedDays } from '@/utils/water/week';

const HOUR = 60 * 60 * 1000;

describe('water day summary', () => {
  const settings = { automatic: true, workoutBonus: true, manualGoalMl: null };

  it('adds the workout bonus for finished workouts of the day', () => {
    const summary = summarizeWaterDay({
      logs: [{ amountMl: 250 }, { amountMl: 500 }],
      weightKg: 82.4,
      workouts: [
        { startedAt: 0, completedAt: 60 * 60 * 1000, pausedMs: 0 },
        { startedAt: 0, completedAt: 30 * 60 * 1000, pausedMs: 0 },
        { startedAt: 0, completedAt: undefined },
      ],
      settings,
    });

    expect(summary).toEqual({
      drunkMl: 750,
      goal: { baseMl: 2500, workoutBonusMl: 750, totalMl: 3250, source: 'automatic' },
    });
  });

  it('leaves out the bonus when it is off and falls back to a manual goal without weight', () => {
    expect(
      summarizeWaterDay({
        logs: [],
        weightKg: 82.4,
        workouts: [{ startedAt: 0, completedAt: HOUR, pausedMs: 0 }],
        settings: { automatic: true, workoutBonus: false, manualGoalMl: null },
      }).goal
    ).toEqual({ baseMl: 2500, workoutBonusMl: 0, totalMl: 2500, source: 'automatic' });

    expect(
      summarizeWaterDay({
        logs: [],
        weightKg: null,
        workouts: [],
        settings: { automatic: true, workoutBonus: true, manualGoalMl: 2000 },
      }).goal
    ).toEqual({ baseMl: 2000, workoutBonusMl: 0, totalMl: 2000, source: 'manual' });

    expect(
      summarizeWaterDay({
        logs: [],
        weightKg: 82.4,
        workouts: [],
        settings: { automatic: false, workoutBonus: true, manualGoalMl: null },
      }).goal
    ).toBeNull();
  });

  it('measures workout duration without paused time and ignores unfinished workouts', () => {
    const workouts = [
      { startedAt: 0, completedAt: 2 * HOUR, pausedMs: 30 * 60 * 1000 },
      { startedAt: 5 * HOUR, completedAt: 6 * HOUR },
      { startedAt: 9 * HOUR, completedAt: null },
    ];
    expect(finishedWorkouts(workouts)).toHaveLength(2);
    expect(totalWorkoutDurationMs(workouts)).toBe(2.5 * HOUR);
  });

  it('tells whether a moment falls inside a finished workout', () => {
    const workouts = [{ startedAt: 1000, completedAt: 5000 }];
    expect(isWithinWorkout(1000, workouts)).toBe(true);
    expect(isWithinWorkout(3000, workouts)).toBe(true);
    expect(isWithinWorkout(5000, workouts)).toBe(true);
    expect(isWithinWorkout(5001, workouts)).toBe(false);
    expect(isWithinWorkout(3000, [{ startedAt: 1000, completedAt: null }])).toBe(false);
  });
});

describe('water log time', () => {
  it('logs today at the current moment and past days at local noon', () => {
    const now = new Date(2026, 5, 10, 18, 30, 0);
    expect(logMomentForDay(new Date(2026, 5, 10), now)).toBe(now.getTime());
    expect(logMomentForDay(new Date(2026, 5, 9), now)).toBe(
      new Date(2026, 5, 9, 12, 0, 0, 0).getTime()
    );
  });

  it('shows the stored offset instead of the device timezone', () => {
    const lateMoment = Date.UTC(2026, 5, 10, 22, 30);
    expect(formatWaterLogTime(lateMoment, '+02:00')).toBe('00:30');
    expect(formatWaterLogTime(lateMoment, '-05:00')).toBe('17:30');
  });
});

describe('water week days', () => {
  it('lays Monday to Sunday around the date and counts elapsed days', () => {
    const thursday = new Date(2026, 5, 11);
    const days = weekDaysFromMonday(thursday);
    expect(days.map((day) => day.getDate())).toEqual([8, 9, 10, 11, 12, 13, 14]);
    expect(weekElapsedDays(thursday)).toBe(4);
    expect(weekElapsedDays(new Date(2026, 5, 14))).toBe(7);
  });
});
