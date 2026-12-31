import {
  buildBuckets,
  countInMonth,
  niceAxisMax,
  rangeStart,
  type TrainingEntry,
  weekStreak,
  weekTotals,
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
