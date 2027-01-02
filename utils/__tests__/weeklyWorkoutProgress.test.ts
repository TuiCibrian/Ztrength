import { countStrengthWorkoutsInWeek } from '@/utils/weeklyWorkoutProgress';

const at = (year: number, month: number, day: number, hour = 9, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();

const strength = (startedAt: number, timezone: string | null = null) => ({
  startedAt,
  completedAt: startedAt + 45 * 60 * 1000,
  timezone,
  type: 'strength',
  activity: null,
});

const TODAY = at(2026, 12, 28, 8);

describe('countStrengthWorkoutsInWeek', () => {
  it('counts only finished strength workouts in the chosen local week', () => {
    const workouts = [
      strength(at(2026, 12, 28, 7)),
      strength(at(2026, 12, 29, 7)),
      { ...strength(at(2026, 12, 30, 7)), type: 'cardio', activity: 'walk' },
      { ...strength(at(2026, 12, 30, 8)), type: null, activity: 'padel' },
      strength(at(2026, 12, 30, 9)),
      { ...strength(at(2026, 12, 30, 10)), completedAt: null },
    ];

    expect(countStrengthWorkoutsInWeek(workouts, TODAY, 1)).toBe(3);
  });

  it('follows Saturday, Monday and Sunday week starts', () => {
    const workouts = [
      strength(at(2026, 12, 20, 10)),
      strength(at(2026, 12, 26, 10)),
      strength(at(2026, 12, 27, 10)),
    ];
    const today = at(2026, 12, 27, 12);

    expect(countStrengthWorkoutsInWeek(workouts, today, 6)).toBe(2);
    expect(countStrengthWorkoutsInWeek(workouts, today, 0)).toBe(1);
    expect(countStrengthWorkoutsInWeek(workouts, today, 1)).toBe(2);
  });

  it('uses the local start day when a workout crosses midnight', () => {
    const acrossMidnight = {
      startedAt: Date.UTC(2026, 11, 27, 23, 30),
      completedAt: Date.UTC(2026, 11, 28, 0, 30),
      timezone: '+00:00',
      type: 'strength',
      activity: null,
    };
    const mondayMorning = strength(at(2026, 12, 28, 7));
    const workouts = [acrossMidnight, mondayMorning];

    expect(countStrengthWorkoutsInWeek(workouts, TODAY, 1)).toBe(1);
    expect(countStrengthWorkoutsInWeek(workouts, TODAY, 0)).toBe(2);
  });

  it('takes the recorded timezone start day over the device day', () => {
    const lateSundayUtc = {
      startedAt: Date.UTC(2026, 11, 27, 23, 0),
      completedAt: Date.UTC(2026, 11, 28, 0, 0),
      timezone: '+02:00',
      type: 'strength',
      activity: null,
    };

    expect(countStrengthWorkoutsInWeek([lateSundayUtc], TODAY, 1)).toBe(1);
  });
});
