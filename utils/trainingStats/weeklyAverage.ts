import { trainingRules } from '@/utils/rules/training';

import {
  firstFinishedWorkoutDay,
  periodRange,
  periodWeeks,
  type StatsPeriod,
  workoutsInWindow,
} from './periods';
import { countWorkingSets } from './totals';
import type { StatsWorkout } from './types';

export type WeeklyAverageLevel = 'none' | 'blue' | 'yellow' | 'green' | 'orange';

export type WeeklyAverageDisplay = {
  value: number;
  level: WeeklyAverageLevel;
};

export function roundWeeklyAverage(average: number): number {
  return Number.isFinite(average) && average > 0 ? Math.round(average) : 0;
}

function levelForRounded(rounded: number): WeeklyAverageLevel {
  if (rounded <= 0) {
    return 'none';
  }

  const { yellow, green, orange } = trainingRules.trainingStats.weeklyLevels;
  if (rounded < yellow) {
    return 'blue';
  }

  if (rounded < green) {
    return 'yellow';
  }

  if (rounded <= orange) {
    return 'green';
  }

  return 'orange';
}

export function weeklyAverageLevel(average: number): WeeklyAverageLevel {
  return levelForRounded(roundWeeklyAverage(average));
}

export function weeklyAverageDisplay(average: number): WeeklyAverageDisplay {
  const value = roundWeeklyAverage(average);
  return { value, level: levelForRounded(value) };
}

export type WeeklyLevelRange = {
  level: Exclude<WeeklyAverageLevel, 'none'>;
  from: number;
  to: number | null;
};

export function weeklyLevelRanges(): WeeklyLevelRange[] {
  const { yellow, green, orange } = trainingRules.trainingStats.weeklyLevels;
  return [
    { level: 'blue', from: 1, to: yellow - 1 },
    { level: 'yellow', from: yellow, to: green - 1 },
    { level: 'green', from: green, to: orange },
    { level: 'orange', from: orange + 1, to: null },
  ];
}

export function weeklyTargetSets(): number {
  return trainingRules.trainingStats.weeklyLevels.green;
}

export function periodWeeklyAverage({
  workouts,
  period,
  today,
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
}): WeeklyAverageDisplay & { weeks: number; sets: number } {
  const range = periodRange(period, today);
  const periodWorkouts = workoutsInWindow(workouts, range.current);
  const weeks = periodWeeks({
    period,
    today,
    firstWorkoutDay: firstFinishedWorkoutDay(workouts),
  });
  const sets = countWorkingSets(periodWorkouts);
  const average = sets / weeks;
  return { ...weeklyAverageDisplay(average), weeks, sets };
}
