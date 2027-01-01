import {
  isMonthInProgress,
  monthWorkoutsByDay,
  monthsWithWorkouts,
} from '@/utils/trainingStats/monthReport';

import { at, block, exercise, workout } from './fixtures';

const bench = exercise('bench', { name: 'Bench' });

describe('monthReport helpers', () => {
  it('marks only the calendar month of today as in progress', () => {
    expect(isMonthInProgress(at(2026, 12, 1), at(2026, 12, 31, 23, 59))).toBe(true);
    expect(isMonthInProgress(at(2026, 12, 15), at(2027, 1, 1, 0, 1))).toBe(false);
  });

  it('lists finished months with workouts, newest first, once each', () => {
    const items = [
      workout({
        id: 'nov-1',
        startedAt: at(2026, 11, 2),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'nov-2',
        startedAt: at(2026, 11, 20),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'dec-1',
        startedAt: at(2026, 12, 5),
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
      workout({
        id: 'oct-open',
        startedAt: at(2026, 10, 5),
        completedAt: null,
        exercises: [block(bench, [{ weight: 80, reps: 8 }])],
      }),
    ];

    expect(monthsWithWorkouts(items)).toEqual([at(2026, 12, 1, 0), at(2026, 11, 1, 0)]);
  });

  it('groups finished workouts of the month by their local workout day', () => {
    const early = workout({
      id: 'dec3-a',
      startedAt: at(2026, 12, 3, 8),
      exercises: [block(bench, [{ weight: 80, reps: 8 }])],
    });
    const late = workout({
      id: 'dec3-b',
      startedAt: at(2026, 12, 3, 19),
      exercises: [block(bench, [{ weight: 90, reps: 8 }])],
    });
    const otherMonth = workout({
      id: 'nov1',
      startedAt: at(2026, 11, 1),
      exercises: [block(bench, [{ weight: 70, reps: 8 }])],
    });
    const unfinished = workout({
      id: 'dec4-open',
      startedAt: at(2026, 12, 4),
      completedAt: null,
      exercises: [block(bench, [{ weight: 70, reps: 8 }])],
    });

    const byDay = monthWorkoutsByDay([late, early, otherMonth, unfinished], at(2026, 12, 15));

    expect([...byDay.keys()]).toEqual([at(2026, 12, 3, 0)]);
    expect(byDay.get(at(2026, 12, 3, 0))?.map((item) => item.id)).toEqual(['dec3-a', 'dec3-b']);
  });
});
