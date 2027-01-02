import { isWorkingSet } from '@/utils/workoutSetCompletion';

import { isStrengthWorkout } from './day';
import { periodRange, type StatsPeriod, workoutsInWindow } from './periods';
import type { StatsWorkout } from './types';

export type MainExercise = {
  exerciseId: string;
  exerciseName: string;
  workoutCount: number;
  setCount: number;
};

export function rankMainExercises(workouts: readonly StatsWorkout[]): MainExercise[] {
  const rows = new Map<
    string,
    { exerciseName: string; workoutIds: Set<string>; setCount: number }
  >();

  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    const setsByExercise = new Map<string, { name: string; count: number }>();
    for (const block of workout.exercises) {
      let counted = 0;
      for (const set of block.sets) {
        if (isWorkingSet(set)) {
          counted += 1;
        }
      }

      if (counted === 0) {
        continue;
      }

      const existing = setsByExercise.get(block.exerciseId);
      const name = block.exercise.name || block.exerciseId;
      if (existing) {
        existing.count += counted;
        if (block.exercise.name) {
          existing.name = block.exercise.name;
        }
      } else {
        setsByExercise.set(block.exerciseId, { name, count: counted });
      }
    }

    for (const [exerciseId, entry] of setsByExercise) {
      let row = rows.get(exerciseId);
      if (!row) {
        row = { exerciseName: entry.name, workoutIds: new Set(), setCount: 0 };
        rows.set(exerciseId, row);
      } else if (entry.name && entry.name !== exerciseId) {
        row.exerciseName = entry.name;
      }

      row.workoutIds.add(workout.id);
      row.setCount += entry.count;
    }
  }

  return [...rows.entries()]
    .map(([exerciseId, row]) => ({
      exerciseId,
      exerciseName: row.exerciseName,
      workoutCount: row.workoutIds.size,
      setCount: row.setCount,
    }))
    .sort(
      (a, b) =>
        b.workoutCount - a.workoutCount ||
        b.setCount - a.setCount ||
        a.exerciseName.localeCompare(b.exerciseName) ||
        a.exerciseId.localeCompare(b.exerciseId)
    );
}

export function mainExercisesInPeriod({
  workouts,
  period,
  today,
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
}): MainExercise[] {
  return rankMainExercises(workoutsInWindow(workouts, periodRange(period, today).current));
}
