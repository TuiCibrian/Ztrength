import type { WorkoutDurationFields } from '@/utils/workoutDuration';
import { workoutDurationMs } from '@/utils/workoutDuration';

import type { WaterGoalBreakdown } from './goal';
import { resolveWaterGoal } from './goal';
import { sumWaterMl } from './weeklyAverage';

export type WaterGoalSettings = {
  automatic: boolean;
  workoutBonus: boolean;
  manualGoalMl: number | null;
};

export type WaterDaySummary = {
  drunkMl: number;
  goal: WaterGoalBreakdown | null;
};

export function isFinishedWorkout(workout: WorkoutDurationFields): boolean {
  return typeof workout.completedAt === 'number' && Number.isFinite(workout.completedAt);
}

export function finishedWorkouts<T extends WorkoutDurationFields>(workouts: readonly T[]): T[] {
  return workouts.filter(isFinishedWorkout);
}

export function totalWorkoutDurationMs(workouts: readonly WorkoutDurationFields[]): number {
  return finishedWorkouts(workouts).reduce(
    (total, workout) => total + workoutDurationMs(workout),
    0
  );
}

export function isWithinWorkout(
  loggedAt: number,
  workouts: readonly WorkoutDurationFields[]
): boolean {
  return finishedWorkouts(workouts).some(
    (workout) => loggedAt >= workout.startedAt && loggedAt <= (workout.completedAt as number)
  );
}

export function summarizeWaterDay(input: {
  logs: readonly { amountMl: number }[];
  weightKg: number | null | undefined;
  workouts: readonly WorkoutDurationFields[];
  settings: WaterGoalSettings;
}): WaterDaySummary {
  const { logs, weightKg, workouts, settings } = input;
  return {
    drunkMl: sumWaterMl(logs.map(({ amountMl }) => amountMl)),
    goal: resolveWaterGoal({
      weightKg: settings.automatic ? weightKg : null,
      manualGoalMl: settings.manualGoalMl,
      automatic: settings.automatic,
      workoutDurationMs: totalWorkoutDurationMs(workouts),
      includeWorkoutBonus: settings.workoutBonus,
    }),
  };
}
