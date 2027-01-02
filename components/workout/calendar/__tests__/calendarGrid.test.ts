import {
  buildCalendarMonths,
  monthsSinceFirstWorkout,
} from '@/components/workout/calendar/calendarGrid';

const day = (year: number, month: number, date: number) =>
  new Date(year, month - 1, date).getTime();

const TODAY = day(2026, 12, 31);
const entries = [
  { id: 'late', day: day(2026, 12, 3), startedAt: day(2026, 12, 3) + 2 },
  { id: 'early', day: day(2026, 12, 3), startedAt: day(2026, 12, 3) + 1 },
  { id: 'old', day: day(2026, 10, 30), startedAt: day(2026, 10, 30) },
];

describe('calendar grid', () => {
  it('lists the newest month first with its workout count', () => {
    const months = buildCalendarMonths({ entries, today: TODAY, weekStartsOn: 1, months: 3 });

    expect(months.map((month) => [month.start, month.count])).toEqual([
      [day(2026, 12, 1), 2],
      [day(2026, 11, 1), 0],
      [day(2026, 10, 1), 1],
    ]);
  });

  it('pads the first week according to the week start', () => {
    const blanks = (weekStartsOn: 0 | 1 | 6) =>
      buildCalendarMonths({ entries, today: TODAY, weekStartsOn, months: 1 })[0].cells.filter(
        (cell) => cell === null
      ).length;

    expect(blanks(1)).toBe(1);
    expect(blanks(0)).toBe(2);
  });

  it('marks today and keeps the workouts of a day in start order', () => {
    const [month] = buildCalendarMonths({ entries, today: TODAY, weekStartsOn: 1, months: 1 });
    const cells = month.cells.filter((cell) => cell !== null);

    expect(cells[2].workoutIds).toEqual(['early', 'late']);
    expect(cells.filter((cell) => cell.isToday).map((cell) => cell.day)).toEqual([TODAY]);
  });

  it('reaches back to the first workout', () => {
    expect(monthsSinceFirstWorkout(entries, TODAY)).toBe(3);
    expect(monthsSinceFirstWorkout([], TODAY)).toBe(1);
  });

  it('keeps cardio activities in the day list but out of the month count', () => {
    const withWalk = [
      ...entries,
      {
        id: 'walk',
        day: day(2026, 12, 5),
        startedAt: day(2026, 12, 5) + 1,
        completedAt: day(2026, 12, 5) + 1800_000,
        type: 'cardio',
        activity: 'walk',
      },
    ];
    const [month] = buildCalendarMonths({
      entries: withWalk,
      today: TODAY,
      weekStartsOn: 1,
      months: 1,
    });

    expect(month.count).toBe(2);
    const walkDay = month.cells.filter((cell) => cell !== null && cell.day === day(2026, 12, 5))[0];
    expect(walkDay?.workoutIds).toEqual(['walk']);
    expect(walkDay?.strengthWorkoutIds).toEqual([]);
    expect(walkDay?.sportWorkoutIds).toEqual(['walk']);
    expect(walkDay?.sportActivity).toBe('walk');
  });

  it('marks rest days and hides the rest mark when a workout wins the day', () => {
    const restDays = new Set([day(2026, 12, 3), day(2026, 12, 6), day(2026, 12, 20)]);
    const [month] = buildCalendarMonths({
      entries,
      today: TODAY,
      weekStartsOn: 1,
      months: 1,
      restDays,
    });
    const cell = (date: number) => month.cells.find((item) => item?.day === day(2026, 12, date));

    expect(cell(6)).toMatchObject({ isRestDay: true, showsRestMark: true });
    expect(cell(20)).toMatchObject({ isRestDay: true, showsRestMark: true });
    expect(cell(3)).toMatchObject({
      isRestDay: true,
      showsRestMark: false,
      workoutIds: ['early', 'late'],
      strengthWorkoutIds: ['early', 'late'],
    });
    expect(cell(4)).toMatchObject({ isRestDay: false, showsRestMark: false });
  });
});
