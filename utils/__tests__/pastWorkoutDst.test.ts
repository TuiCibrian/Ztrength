import { buildPastWorkoutWindow } from '@/utils/pastWorkout';
import { getTimezoneAt } from '@/utils/timezone';
import { workoutDay } from '@/utils/trainingStats/day';

function findDstTransitions(year: number) {
  const transitions: { year: number; month: number; day: number; hour: number }[] = [];
  for (let month = 0; month < 12; month += 1) {
    const days = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= days; day += 1) {
      const beforeNoon = new Date(year, month, day - 1, 12).getTimezoneOffset();
      const noon = new Date(year, month, day, 12).getTimezoneOffset();
      if (beforeNoon === noon) {
        continue;
      }

      for (let hour = 1; hour < 24; hour += 1) {
        const before = new Date(year, month, day, hour - 1).getTimezoneOffset();
        const after = new Date(year, month, day, hour).getTimezoneOffset();
        if (before !== after) {
          transitions.push({ year, month, day, hour });
          break;
        }
      }
    }
  }

  return transitions;
}

describe('past workout timing across daylight saving changes', () => {
  it('keeps elapsed minutes and the selected local day across midnight', () => {
    const day = new Date(2026, 11, 18);
    const window = buildPastWorkoutWindow(day, 23 * 60 + 30, 60)!;

    expect(window.completedAt - window.startedAt).toBe(60 * 60_000);
    expect(new Date(window.startedAt).getDate()).toBe(18);
    expect(new Date(window.completedAt).getDate()).toBe(19);
    expect(window.timezone).toBe(getTimezoneAt(window.startedAt));
    expect(workoutDay({ startedAt: window.startedAt, timezone: window.timezone })).toBe(
      new Date(2026, 11, 18).getTime()
    );
  });

  it('keeps elapsed minutes across every local daylight saving change in the year', () => {
    const transitions = findDstTransitions(2026);
    for (const transition of transitions) {
      const { year, month, day, hour } = transition;
      const dayDate = new Date(year, month, day);
      const startMinutes = (hour - 1) * 60 + 30;
      const window = buildPastWorkoutWindow(dayDate, startMinutes, 60)!;

      expect(window.startedAt).toBe(new Date(year, month, day, hour - 1, 30, 0, 0).getTime());
      expect(window.completedAt - window.startedAt).toBe(60 * 60_000);
      expect(window.timezone).toBe(getTimezoneAt(window.startedAt));
      expect(getTimezoneAt(window.startedAt)).not.toBe(getTimezoneAt(window.completedAt));
      expect(workoutDay({ startedAt: window.startedAt, timezone: window.timezone })).toBe(
        dayDate.getTime()
      );
    }
  });
});
