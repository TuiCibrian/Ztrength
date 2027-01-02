import {
  buildBuckets,
  countInMonth,
  goalSessionsForWeek,
  niceAxisMax,
  presentWeeklyGoal,
  rangeStart,
  type TrainingEntry,
  weekStreak,
  weekTotals,
  weeklyGoalForDay,
} from '@/utils/trainingProfile';

const day = (year: number, month: number, date: number) =>
  new Date(year, month - 1, date).getTime();

const entry = (id: string, at: number, durationMinutes = 60, volumeKg = 100): TrainingEntry => ({
  id,
  day: at,
  durationMinutes,
  volumeKg,
});

const TODAY = day(2026, 12, 31);

describe('weekStreak', () => {
  it('counts consecutive weeks ending this week', () => {
    const entries = [entry('a', day(2026, 12, 29)), entry('b', day(2026, 12, 22))];

    expect(weekStreak([...entries, entry('c', day(2026, 12, 8))], TODAY, 1)).toBe(2);
  });

  it('keeps the streak of last week while this one has no workout yet', () => {
    expect(weekStreak([entry('a', day(2026, 12, 27))], TODAY, 1)).toBe(1);
  });

  it('is zero after a whole week off', () => {
    expect(weekStreak([entry('a', day(2026, 12, 20))], TODAY, 1)).toBe(0);
  });

  it('follows the week start of the locale', () => {
    const sunday = [entry('a', day(2026, 12, 27))];

    expect(weekTotals(sunday, TODAY, 0).durationMinutes).toBe(60);
    expect(weekTotals(sunday, TODAY, 1).durationMinutes).toBe(0);
  });

  it('crosses a daylight saving change without losing a week', () => {
    const entries = [entry('a', day(2026, 3, 30)), entry('b', day(2026, 3, 23))];

    expect(weekStreak(entries, day(2026, 4, 1), 1)).toBe(2);
  });

  it('counts only weeks that reach the weekly goal', () => {
    const entries = [
      entry('a', day(2026, 12, 29)),
      entry('b', day(2026, 12, 30)),
      entry('c', day(2026, 12, 22)),
      entry('d', day(2026, 12, 23)),
      entry('e', day(2026, 12, 15)),
    ];

    expect(weekStreak(entries, TODAY, 1, { goalSessionsPerWeek: 2 })).toBe(2);
  });

  it('does not let the week in progress break the streak before it ends', () => {
    const entries = [
      entry('a', day(2026, 12, 22)),
      entry('b', day(2026, 12, 23)),
      entry('c', day(2026, 12, 15)),
      entry('d', day(2026, 12, 16)),
      entry('e', day(2026, 12, 8)),
    ];

    expect(weekStreak(entries, TODAY, 1, { goalSessionsPerWeek: 2 })).toBe(2);
  });

  it('counts the current week once it reaches the goal', () => {
    const entries = [
      entry('a', day(2026, 12, 29)),
      entry('b', day(2026, 12, 30)),
      entry('c', day(2026, 12, 22)),
      entry('d', day(2026, 12, 23)),
    ];

    expect(weekStreak(entries, TODAY, 1, { goalSessionsPerWeek: 2 })).toBe(2);
  });

  it('applies a goal change from this week and keeps the stored goal of past weeks', () => {
    const consistencyGoals = [
      {
        targetSessionsPerWeek: 2,
        createdAt: day(2026, 12, 1) + 10 * 3_600_000,
        effectiveUntil: day(2026, 12, 29) + 10 * 3_600_000,
      },
      {
        targetSessionsPerWeek: 1,
        createdAt: day(2026, 12, 29) + 10 * 3_600_000,
        effectiveUntil: null,
      },
    ];

    expect(goalSessionsForWeek(day(2026, 12, 28), 1, { consistencyGoals })).toBe(1);
    expect(goalSessionsForWeek(day(2026, 12, 21), 1, { consistencyGoals })).toBe(2);
    expect(
      weekStreak([entry('a', day(2026, 12, 29)), entry('b', day(2026, 12, 22))], TODAY, 1, {
        consistencyGoals,
      })
    ).toBe(1);
  });

  it('keeps past weeks on their stored goal after raising the goal this week', () => {
    const consistencyGoals = [
      {
        targetSessionsPerWeek: 1,
        createdAt: day(2026, 12, 1),
        effectiveUntil: day(2026, 12, 29),
      },
      { targetSessionsPerWeek: 3, createdAt: day(2026, 12, 29), effectiveUntil: null },
    ];
    const entries = [
      entry('a', day(2026, 12, 28)),
      entry('b', day(2026, 12, 29)),
      entry('c', day(2026, 12, 30)),
      entry('d', day(2026, 12, 22)),
      entry('e', day(2026, 12, 15)),
      entry('f', day(2026, 12, 16)),
      entry('g', day(2026, 12, 8)),
    ];

    expect(weekStreak(entries, TODAY, 1, { consistencyGoals })).toBe(4);
  });

  it('uses the present goal for past weeks before any goal was stored', () => {
    const consistencyGoals = [
      { targetSessionsPerWeek: 2, createdAt: day(2026, 12, 21), effectiveUntil: null },
    ];
    const entries = [
      entry('a', day(2026, 12, 29)),
      entry('b', day(2026, 12, 30)),
      entry('c', day(2026, 12, 22)),
      entry('d', day(2026, 12, 23)),
      entry('e', day(2026, 12, 15)),
      entry('f', day(2026, 12, 16)),
      entry('g', day(2026, 12, 8)),
    ];

    expect(weekStreak(entries, TODAY, 1, { consistencyGoals })).toBe(3);
  });

  it('reads the present goal from the active period, or the latest stored one', () => {
    expect(presentWeeklyGoal([])).toBeNull();
    expect(
      presentWeeklyGoal([
        { targetSessionsPerWeek: 2, createdAt: 1, effectiveUntil: 5 },
        { targetSessionsPerWeek: 4, createdAt: 5, effectiveUntil: null },
      ])
    ).toBe(4);
    expect(presentWeeklyGoal([{ targetSessionsPerWeek: 3, createdAt: 1, effectiveUntil: 5 }])).toBe(
      3
    );
  });

  it('gives the goal in force for each week and no goal when none exists', () => {
    const consistencyGoals = [
      {
        targetSessionsPerWeek: 3,
        createdAt: day(2026, 12, 1),
        effectiveUntil: day(2026, 12, 28) + 10 * 3_600_000,
      },
      {
        targetSessionsPerWeek: 2,
        createdAt: day(2026, 12, 28) + 10 * 3_600_000,
        effectiveUntil: null,
      },
    ];
    const sundayGoals = [
      {
        targetSessionsPerWeek: 3,
        createdAt: day(2026, 12, 1),
        effectiveUntil: day(2026, 12, 27) + 10 * 3_600_000,
      },
      {
        targetSessionsPerWeek: 2,
        createdAt: day(2026, 12, 27) + 10 * 3_600_000,
        effectiveUntil: null,
      },
    ];

    expect(weeklyGoalForDay(day(2026, 12, 28), 1, consistencyGoals)).toBe(2);
    expect(weeklyGoalForDay(day(2026, 12, 21), 1, consistencyGoals)).toBe(3);
    expect(weeklyGoalForDay(day(2026, 12, 27), 0, sundayGoals)).toBe(2);
    expect(weeklyGoalForDay(day(2026, 12, 20), 0, sundayGoals)).toBe(3);
    expect(weeklyGoalForDay(day(2026, 12, 28), 1, [])).toBeNull();
  });
});

describe('buckets', () => {
  const entries = [
    entry('a', day(2026, 12, 28), 50, 1000),
    entry('b', day(2026, 12, 30), 40, 500),
    entry('c', day(2026, 11, 2), 30, 200),
    entry('old', day(2025, 3, 10), 90, 900),
  ];

  it('gives 13 weekly buckets ending in the current week', () => {
    const buckets = buildBuckets({
      entries,
      range: '3m',
      today: TODAY,
      weekStartsOn: 1,
      repsByWorkout: new Map([
        ['a', 10],
        ['b', 5],
      ]),
    });

    expect(buckets).toHaveLength(13);
    expect(buckets[12]).toEqual({
      start: day(2026, 12, 28),
      durationMinutes: 90,
      volumeKg: 1500,
      reps: 15,
    });
  });

  it('groups a year by month', () => {
    const buckets = buildBuckets({ entries, range: '1y', today: TODAY, weekStartsOn: 1 });

    expect(buckets).toHaveLength(12);
    expect(buckets[0].start).toBe(day(2026, 1, 1));
    expect(buckets[10].durationMinutes).toBe(30);
  });

  it('reaches back to the first workout for everything', () => {
    expect(rangeStart(entries, 'all', TODAY, 1)).toBe(day(2025, 3, 1));
    expect(rangeStart([], 'all', TODAY, 1)).toBe(day(2026, 7, 1));
  });
});

it('counts the workouts of the current month', () => {
  expect(countInMonth([entry('a', TODAY), entry('b', day(2025, 12, 31))], TODAY)).toBe(1);
});

it('rounds the axis up to a readable figure', () => {
  expect(niceAxisMax(0)).toBe(4);
  expect(niceAxisMax(3.3)).toBe(4);
  expect(niceAxisMax(6840)).toBe(10000);
});
