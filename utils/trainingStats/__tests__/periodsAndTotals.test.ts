import { isStrengthWorkout, workoutDay } from '@/utils/trainingStats/day';
import {
  periodRange,
  periodWeeks,
  STATS_PERIODS,
  workoutsInWindow,
} from '@/utils/trainingStats/periods';
import {
  comparePeriodTotals,
  differenceBetweenTotals,
  summarizeTotals,
} from '@/utils/trainingStats/totals';
import {
  periodWeeklyAverage,
  weeklyAverageDisplay,
  weeklyAverageLevel,
} from '@/utils/trainingStats/weeklyAverage';

import { at, block, exercise, walk, workout } from './fixtures';

const bench = exercise('bench');
const TODAY = at(2026, 12, 31, 0, 0);

describe('periodRange', () => {
  it('gives the four periods', () => {
    expect(STATS_PERIODS).toEqual(['30d', '3m', '1y', 'all']);
  });

  it('builds calendar windows with an equal previous window', () => {
    const r30 = periodRange('30d', TODAY);
    expect(r30.current).toEqual({
      start: at(2026, 12, 2, 0, 0),
      endExclusive: at(2027, 1, 1, 0, 0),
    });
    expect(r30.previous).toEqual({
      start: at(2026, 11, 2, 0, 0),
      endExclusive: at(2026, 12, 2, 0, 0),
    });

    const r3m = periodRange('3m', TODAY);
    expect(r3m.current).toEqual({
      start: at(2026, 10, 1, 0, 0),
      endExclusive: at(2027, 1, 1, 0, 0),
    });
    expect(r3m.previous).toEqual({
      start: at(2026, 7, 1, 0, 0),
      endExclusive: at(2026, 10, 1, 0, 0),
    });

    const r1y = periodRange('1y', TODAY);
    expect(r1y.current).toEqual({
      start: at(2026, 1, 1, 0, 0),
      endExclusive: at(2027, 1, 1, 0, 0),
    });
    expect(r1y.previous).toEqual({
      start: at(2025, 1, 1, 0, 0),
      endExclusive: at(2026, 1, 1, 0, 0),
    });

    const all = periodRange('all', TODAY);
    expect(all.current).toEqual({ start: null, endExclusive: at(2027, 1, 1, 0, 0) });
    expect(all.previous).toBeNull();
  });

  it('uses calendar days across a daylight saving change, not 24 hour multiples', () => {
    const today = at(2026, 4, 1, 0, 0);
    const range = periodRange('30d', today);
    expect(range.current.start).toBe(at(2026, 3, 3, 0, 0));
    expect(range.current.endExclusive).toBe(at(2026, 4, 2, 0, 0));
  });

  it('belongs a workout to the local day it started in its stored offset', () => {
    const instant = Date.UTC(2026, 11, 31, 23, 30);
    const positive = workout({
      id: 'positive',
      startedAt: instant,
      timezone: '+02:00',
      exercises: [block(bench, [{ weight: 100, reps: 10 }])],
    });
    const negative = workout({
      id: 'negative',
      startedAt: instant,
      timezone: '-05:00',
      exercises: [block(bench, [{ weight: 100, reps: 10 }])],
    });
    const range = periodRange('30d', TODAY);

    expect(workoutDay(positive)).toBe(at(2027, 1, 1, 0, 0));
    expect(workoutDay(negative)).toBe(at(2026, 12, 31, 0, 0));
    expect(workoutsInWindow([positive], range.current)).toHaveLength(0);
    expect(workoutsInWindow([negative], range.current)).toHaveLength(1);
  });

  it('excludes a workout outside the window and includes both edges', () => {
    const local = at(2026, 12, 1, 0, 0);
    const first = at(2026, 12, 2, 0, 0);
    const last = at(2026, 12, 31, 23, 0);
    const before = workout({
      id: 'before',
      startedAt: new Date(2026, 11, 1, 23, 0).getTime(),
      exercises: [block(bench, [])],
    });
    const firstWorkout = workout({
      id: 'first',
      startedAt: first,
      exercises: [block(bench, [])],
    });
    const lastWorkout = workout({
      id: 'last',
      startedAt: last,
      exercises: [block(bench, [])],
    });
    const range = periodRange('30d', TODAY);

    expect(local).toBeLessThan(first);
    expect(
      workoutsInWindow([before, firstWorkout, lastWorkout], range.current).map((w) => w.id)
    ).toEqual(['first', 'last']);
  });
});

describe('a week with only walks', () => {
  it('keeps walks out of strength totals, duration and weekly sets', () => {
    const walks = [
      walk('walk-mon', at(2026, 12, 28, 9)),
      walk('walk-wed', at(2026, 12, 30, 18)),
      walk('walk-fri', at(2026, 12, 25, 8)),
    ];

    expect(isStrengthWorkout(walks[0])).toBe(false);
    expect(workoutsInWindow(walks, periodRange('30d', TODAY).current)).toEqual([]);
    expect(summarizeTotals(walks)).toEqual({
      workouts: 0,
      durationMs: 0,
      averageDurationMs: null,
      volumeKg: 0,
      sets: 0,
    });
    expect(periodWeeklyAverage({ workouts: walks, period: '30d', today: TODAY })).toMatchObject({
      sets: 0,
      value: 0,
      level: 'none',
    });
  });
});

describe('isStrengthWorkout semantics', () => {
  const finishedAt = at(2026, 12, 28, 9);

  it('accepts only finished strength workouts, including legacy rows without type or activity', () => {
    expect(isStrengthWorkout({ completedAt: finishedAt, type: null, activity: null })).toBe(true);
    expect(isStrengthWorkout({ completedAt: finishedAt, type: 'strength', activity: null })).toBe(
      true
    );
    expect(isStrengthWorkout({ completedAt: finishedAt })).toBe(true);
  });

  it('rejects cardio, legacy cardio with only activity, unfinished and malformed rows', () => {
    expect(isStrengthWorkout({ completedAt: finishedAt, type: 'cardio', activity: 'walk' })).toBe(
      false
    );
    expect(isStrengthWorkout({ completedAt: finishedAt, type: 'cardio', activity: null })).toBe(
      false
    );
    expect(isStrengthWorkout({ completedAt: finishedAt, type: null, activity: 'walk' })).toBe(
      false
    );
    expect(
      isStrengthWorkout({ completedAt: finishedAt, type: 'strength', activity: 'padel' })
    ).toBe(false);
    expect(isStrengthWorkout({ completedAt: null, type: 'strength', activity: null })).toBe(false);
    expect(isStrengthWorkout({ completedAt: Number.NaN, type: 'strength', activity: null })).toBe(
      false
    );
  });
});

describe('totals', () => {
  it('adds workouts, duration, volume and sets', () => {
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 10, 10),
      completedAt: at(2026, 12, 10, 11),
      exercises: [
        block(bench, [
          { setType: 'warmup', weight: 40, reps: 10 },
          { weight: 100, reps: 10 },
          { weight: 90, reps: 8, setType: 'drop_set' },
        ]),
      ],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 12, 10),
      completedAt: at(2026, 12, 12, 10, 30),
      pausedMs: 10 * 60_000,
      exercises: [block(bench, [{ weight: 80, reps: 10, setType: 'failure' }])],
    });

    expect(summarizeTotals([w1, w2])).toEqual({
      workouts: 2,
      durationMs: 60 * 60_000 + 20 * 60_000,
      averageDurationMs: (60 * 60_000 + 20 * 60_000) / 2,
      volumeKg: 100 * 10 + 90 * 8 + 80 * 10,
      sets: 3,
    });
  });

  it('does not let an imported workout with no real duration lower the average', () => {
    const normal = workout({
      id: 'normal',
      startedAt: at(2026, 12, 10, 10),
      completedAt: at(2026, 12, 10, 10, 40),
      exercises: [block(bench, [{ weight: 100, reps: 10 }])],
    });
    const imported = workout({
      id: 'imported',
      startedAt: at(2026, 12, 11, 10),
      completedAt: at(2026, 12, 11, 10),
      exercises: [block(bench, [{ weight: 100, reps: 10 }])],
    });

    const totals = summarizeTotals([normal, imported]);
    expect(totals.workouts).toBe(2);
    expect(totals.durationMs).toBe(40 * 60_000);
    expect(totals.averageDurationMs).toBe(40 * 60_000);
  });

  it('leaves the average empty when no workout has a duration', () => {
    const imported = workout({
      id: 'imported',
      startedAt: at(2026, 12, 11, 10),
      completedAt: at(2026, 12, 11, 10),
      exercises: [block(bench, [])],
    });
    expect(summarizeTotals([imported]).averageDurationMs).toBeNull();
  });

  it('compares with the previous period and has no difference for everything', () => {
    const current = workout({
      id: 'current',
      startedAt: at(2026, 12, 10, 10),
      exercises: [block(bench, [{ weight: 100, reps: 10 }])],
    });
    const previous = workout({
      id: 'previous',
      startedAt: at(2026, 11, 15, 10),
      exercises: [
        block(bench, [
          { weight: 90, reps: 10 },
          { weight: 80, reps: 10 },
        ]),
      ],
    });
    const result = comparePeriodTotals({
      workouts: [current, previous],
      period: '30d',
      today: TODAY,
    });

    expect(result.totals.workouts).toBe(1);
    expect(result.previous?.totals.workouts).toBe(1);
    expect(result.difference).toEqual({
      workouts: 0,
      durationMs: 0,
      volumeKg: 1000 - 1700,
      sets: -1,
    });

    const all = comparePeriodTotals({ workouts: [current, previous], period: 'all', today: TODAY });
    expect(all.previous).toBeNull();
    expect(all.difference).toBeNull();
    expect(all.totals.workouts).toBe(2);
  });

  it('subtracts totals cleanly', () => {
    const a = { workouts: 3, durationMs: 300, averageDurationMs: 100, volumeKg: 900, sets: 9 };
    const b = { workouts: 1, durationMs: 100, averageDurationMs: 100, volumeKg: 100, sets: 2 };
    expect(differenceBetweenTotals(a, b)).toEqual({
      workouts: 2,
      durationMs: 200,
      volumeKg: 800,
      sets: 7,
    });
  });
});

describe('weekly average and levels', () => {
  it('divides by the calendar weeks of the period', () => {
    expect(
      periodWeeks({ period: '30d', today: TODAY, firstWorkoutDay: at(2020, 1, 1, 0, 0) })
    ).toBe(30 / 7);
    expect(periodWeeks({ period: '3m', today: TODAY, firstWorkoutDay: at(2020, 1, 1, 0, 0) })).toBe(
      92 / 7
    );
    expect(periodWeeks({ period: '1y', today: TODAY, firstWorkoutDay: at(2020, 1, 1, 0, 0) })).toBe(
      365 / 7
    );
  });

  it('divides by the weeks since the first workout when it falls inside the period, at least one', () => {
    expect(
      periodWeeks({ period: '30d', today: TODAY, firstWorkoutDay: at(2026, 12, 31, 0, 0) })
    ).toBe(1);
    expect(
      periodWeeks({ period: '30d', today: TODAY, firstWorkoutDay: at(2026, 12, 21, 0, 0) })
    ).toBe(11 / 7);
    expect(
      periodWeeks({ period: 'all', today: TODAY, firstWorkoutDay: at(2026, 12, 1, 0, 0) })
    ).toBe(31 / 7);
  });

  it('classifies the rounded weekly average into the five levels', () => {
    expect(weeklyAverageLevel(0)).toBe('none');
    expect(weeklyAverageLevel(0.4)).toBe('none');
    expect(weeklyAverageLevel(0.5)).toBe('blue');
    expect(weeklyAverageLevel(4.4)).toBe('blue');
    expect(weeklyAverageLevel(4.5)).toBe('yellow');
    expect(weeklyAverageLevel(9.4)).toBe('yellow');
    expect(weeklyAverageDisplay(9.6)).toEqual({ value: 10, level: 'green' });
    expect(weeklyAverageLevel(20)).toBe('green');
    expect(weeklyAverageDisplay(20.4)).toEqual({ value: 20, level: 'green' });
    expect(weeklyAverageDisplay(20.5)).toEqual({ value: 21, level: 'orange' });
  });

  it('computes the period weekly average sets with the shortened first period', () => {
    const sets = Array.from({ length: 4 }, (_, index) => ({
      id: `s${index}`,
      weight: 100,
      reps: 10,
    }));
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 29, 10),
      exercises: [block(bench, sets)],
    });
    const result = periodWeeklyAverage({ workouts: [w], period: '30d', today: TODAY });
    expect(result.weeks).toBe(1);
    expect(result.sets).toBe(4);
    expect(result.value).toBe(4);
    expect(result.level).toBe('blue');

    const older = workout({
      id: 'w-old',
      startedAt: at(2026, 12, 21, 10),
      exercises: [block(bench, sets)],
    });
    const widened = periodWeeklyAverage({ workouts: [older], period: '30d', today: TODAY });
    expect(widened.weeks).toBeCloseTo(11 / 7);
    expect(widened.sets).toBe(4);
    expect(widened.value).toBe(3);
    expect(widened.level).toBe('blue');
  });
});
