import {
  monthReport,
  monthTrainingGrid,
  monthWindow,
  monthWorkoutsByDay,
  monthsWithWorkouts,
} from '@/utils/trainingStats/monthReport';

import { at, block, exercise, walk, workout } from './fixtures';

const bench = exercise('bench', { name: 'Bench' });
const squat = exercise('squat', { name: 'Squat' });

describe('monthReport', () => {
  it('uses calendar month windows', () => {
    expect(monthWindow(at(2026, 12, 15))).toEqual({
      start: at(2026, 12, 1, 0, 0),
      endExclusive: at(2027, 1, 1, 0, 0),
    });
    expect(monthWindow(at(2026, 2, 10))).toEqual({
      start: at(2026, 2, 1, 0, 0),
      endExclusive: at(2026, 3, 1, 0, 0),
    });
  });

  it('builds the month grid with trained days marked inside the month only', () => {
    const w = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(bench, [{ weight: 80, reps: 8 }])],
    });
    const grid = monthTrainingGrid({
      workouts: [w],
      month: at(2026, 12, 15),
      weekStartsOn: 1,
    });

    expect(grid[0]).toMatchObject({ inMonth: false, trained: false });
    expect(grid.find((cell) => cell.inMonth && cell.day === at(2026, 12, 1, 0, 0))).toMatchObject({
      trained: true,
    });
    expect(grid.find((cell) => cell.inMonth && cell.day === at(2026, 12, 2, 0, 0))).toMatchObject({
      trained: false,
    });

    const saturdayGrid = monthTrainingGrid({
      workouts: [w],
      month: at(2026, 12, 15),
      weekStartsOn: 6,
    });
    expect(saturdayGrid[0].date.getDay()).toBe(6);
  });

  it('totals the month, compares with the previous month, lists trained days and records with earlier marks', () => {
    const dec1 = workout({
      id: 'dec1',
      startedAt: at(2026, 12, 1, 10),
      completedAt: at(2026, 12, 1, 11),
      exercises: [block(bench, [{ weight: 80, reps: 8 }])],
    });
    const dec3 = workout({
      id: 'dec3',
      startedAt: at(2026, 12, 3, 10),
      completedAt: at(2026, 12, 3, 10, 30),
      exercises: [block(bench, [{ weight: 90, reps: 8 }])],
    });
    const dec3b = workout({
      id: 'dec3b',
      startedAt: at(2026, 12, 3, 18),
      completedAt: at(2026, 12, 3, 19),
      exercises: [block(squat, [{ weight: 100, reps: 5 }])],
    });
    const nov20 = workout({
      id: 'nov20',
      startedAt: at(2026, 11, 20, 10),
      completedAt: at(2026, 11, 20, 11),
      exercises: [block(bench, [{ weight: 70, reps: 8 }])],
    });

    const report = monthReport({
      workouts: [nov20, dec1, dec3, dec3b],
      month: at(2026, 12, 15),
      today: at(2026, 12, 31, 0, 0),
      weekStartsOn: 1,
    });

    expect(report.totals).toMatchObject({
      workouts: 3,
      sets: 3,
      volumeKg: 80 * 8 + 90 * 8 + 100 * 5,
    });
    expect(report.previousTotals.workouts).toBe(1);
    expect(report.difference.workouts).toBe(2);
    expect(report.trainedDays).toEqual([at(2026, 12, 1, 0, 0), at(2026, 12, 3, 0, 0)]);
    expect(report.records).toHaveLength(1);
    expect(report.records[0]).toMatchObject({
      exerciseId: 'bench',
      type: 'weight',
      workoutId: 'dec3',
      previousBest: { weight: 70, reps: 8, date: nov20.startedAt },
      newRecord: { weight: 90, reps: 8 },
    });
    expect(report.weekStreak).toBe(0);
  });

  it('shows one heaviest-weight row per exercise with the best mark of the month and the mark before it', () => {
    const nov = workout({
      id: 'nov',
      startedAt: at(2026, 11, 10, 10),
      exercises: [block(exercise('ohp', { name: 'Overhead Press' }), [{ weight: 50, reps: 5 }])],
    });
    const dec1 = workout({
      id: 'dec1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(exercise('ohp', { name: 'Overhead Press' }), [{ weight: 52.5, reps: 5 }])],
    });
    const dec2 = workout({
      id: 'dec2',
      startedAt: at(2026, 12, 2, 10),
      exercises: [block(exercise('ohp', { name: 'Overhead Press' }), [{ weight: 55, reps: 5 }])],
    });
    const report = monthReport({
      workouts: [nov, dec1, dec2],
      month: at(2026, 12, 15),
      today: at(2026, 12, 31),
      weekStartsOn: 1,
    });

    expect(report.records).toHaveLength(1);
    expect(report.records[0]).toMatchObject({
      exerciseId: 'ohp',
      exerciseName: 'Overhead Press',
      type: 'weight',
      workoutId: 'dec2',
      previousBest: { weight: 50, reps: 5, date: nov.startedAt },
      newRecord: { weight: 55, reps: 5 },
    });
  });

  it('keeps one row per exercise and record type', () => {
    const nov = workout({
      id: 'nov',
      startedAt: at(2026, 11, 10, 10),
      exercises: [block(bench, [{ weight: 50, reps: 5 }])],
    });
    const dec1 = workout({
      id: 'dec1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(bench, [{ weight: 50, reps: 8 }])],
    });
    const dec2 = workout({
      id: 'dec2',
      startedAt: at(2026, 12, 2, 10),
      exercises: [block(bench, [{ weight: 55, reps: 8 }])],
    });
    const report = monthReport({
      workouts: [nov, dec1, dec2],
      month: at(2026, 12, 15),
      today: at(2026, 12, 31),
      weekStartsOn: 1,
    });

    expect(report.records).toHaveLength(2);
    expect(report.records.find((row) => row.type === 'reps')).toMatchObject({
      exerciseId: 'bench',
      workoutId: 'dec1',
      previousBest: { reps: 5, date: nov.startedAt },
      newRecord: { weight: 50, reps: 8 },
    });
    expect(report.records.find((row) => row.type === 'weight')).toMatchObject({
      exerciseId: 'bench',
      workoutId: 'dec2',
      previousBest: { weight: 50, date: nov.startedAt },
      newRecord: { weight: 55, reps: 8 },
    });
  });

  it('counts no record on the first time an exercise is done', () => {
    const only = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(bench, [{ weight: 100, reps: 5 }])],
    });
    const report = monthReport({
      workouts: [only],
      month: at(2026, 12, 15),
      today: at(2026, 12, 31),
      weekStartsOn: 1,
    });

    expect(report.records).toEqual([]);
  });

  it('computes the week streak at the end of a past month without counting later workouts', () => {
    const weeks = [
      workout({
        id: 'w1',
        startedAt: at(2026, 11, 23, 10),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'w2',
        startedAt: at(2026, 11, 30, 10),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'w3',
        startedAt: at(2026, 12, 7, 10),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'w4',
        startedAt: at(2026, 12, 14, 10),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
    ];

    const report = monthReport({
      workouts: weeks,
      month: at(2026, 11, 15),
      today: at(2026, 12, 31),
      weekStartsOn: 1,
    });

    expect(report.weekStreak).toBe(2);
  });

  it('keeps a week of only walks out of the month report, its calendar and its streak', () => {
    const walks = [
      walk('walk-1', at(2026, 12, 7, 9)),
      walk('walk-2', at(2026, 12, 8, 18)),
      walk('walk-3', at(2026, 12, 9, 7)),
    ];
    const report = monthReport({
      workouts: walks,
      month: at(2026, 12, 15),
      today: at(2026, 12, 9, 0, 0),
      weekStartsOn: 1,
    });

    expect(report.totals.workouts).toBe(0);
    expect(report.trainedDays).toEqual([]);
    expect(report.weekStreak).toBe(0);
    expect(report.records).toEqual([]);
    expect(
      monthTrainingGrid({ workouts: walks, month: at(2026, 12, 15), weekStartsOn: 1 }).some(
        (cell) => cell.trained
      )
    ).toBe(false);
    expect(monthWorkoutsByDay(walks, at(2026, 12, 15)).size).toBe(0);
    expect(monthsWithWorkouts(walks)).toEqual([]);
  });

  it('uses the current day for the streak of the current month', () => {
    const w1 = workout({
      id: 'w1',
      startedAt: at(2026, 12, 1, 10),
      exercises: [block(bench, [{ weight: 80, reps: 8 }])],
    });
    const w2 = workout({
      id: 'w2',
      startedAt: at(2026, 12, 8, 10),
      exercises: [block(bench, [{ weight: 80, reps: 8 }])],
    });

    const report = monthReport({
      workouts: [w1, w2],
      month: at(2026, 12, 15),
      today: at(2026, 12, 9, 0, 0),
      weekStartsOn: 1,
    });

    expect(report.weekStreak).toBe(2);
  });

  it('counts only weeks that reach the consistency goal in the month report', () => {
    const make = (id: string, dayOfMonth: number) =>
      workout({
        id,
        startedAt: at(2026, 12, dayOfMonth, 10),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      });
    const report = monthReport({
      workouts: [make('a', 29), make('b', 30), make('c', 22), make('d', 23), make('e', 15)],
      month: at(2026, 12, 5),
      today: at(2026, 12, 31),
      weekStartsOn: 1,
      consistencyGoals: [
        {
          targetSessionsPerWeek: 2,
          createdAt: at(2026, 11, 1, 10),
          effectiveUntil: null,
        },
      ],
    });

    expect(report.weekStreak).toBe(2);
  });
});
