import { startOfWeek } from 'date-fns';

import { localDayStartMs } from '@/utils/calendarDate';
import type { WeekStart } from '@/utils/trainingProfile';
import { isStrengthWorkout, workoutDay } from '@/utils/trainingStats/day';

export type WeeklyStrengthWorkout = {
  startedAt: number;
  completedAt?: number | null;
  timezone?: string | null;
  type?: string | null;
  activity?: string | null;
};

export function countStrengthWorkoutsInWeek(
  workouts: readonly WeeklyStrengthWorkout[],
  today: Date | number,
  weekStartsOn: WeekStart
): number {
  const todayDay = localDayStartMs(typeof today === 'number' ? new Date(today) : today);
  const weekStart = startOfWeek(todayDay, { weekStartsOn }).getTime();
  let count = 0;
  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    if (startOfWeek(workoutDay(workout), { weekStartsOn }).getTime() === weekStart) {
      count += 1;
    }
  }

  return count;
}
