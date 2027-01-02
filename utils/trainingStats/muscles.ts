import { MUSCLE_TO_SLUGS, type MuscleSlug } from '@/utils/muscleGroupMapping';
import { SECONDARY_SET_WEIGHT } from '@/utils/muscleLoad';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

import { isStrengthWorkout } from './day';
import {
  firstFinishedWorkoutDay,
  periodRange,
  periodWeeks,
  type StatsPeriod,
  workoutsInWindow,
} from './periods';
import { countWorkingSets } from './totals';
import type { StatsMuscleRole, StatsWorkout } from './types';
import { type WeeklyAverageDisplay, weeklyAverageDisplay } from './weeklyAverage';

export type MuscleGroupKey = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'abs';

export const MUSCLE_GROUPS: readonly MuscleGroupKey[] = [
  'chest',
  'back',
  'shoulders',
  'legs',
  'arms',
  'abs',
];

export const SLUG_TO_MUSCLE_GROUP: Record<MuscleSlug, MuscleGroupKey | null> = {
  abs: 'abs',
  adductors: 'legs',
  ankles: null,
  biceps: 'arms',
  calves: 'legs',
  chest: 'chest',
  deltoids: 'shoulders',
  feet: null,
  forearm: 'arms',
  gluteal: 'legs',
  hamstring: 'legs',
  hands: null,
  hair: null,
  head: null,
  knees: null,
  'lower-back': 'back',
  neck: null,
  obliques: 'abs',
  quadriceps: 'legs',
  tibialis: null,
  trapezius: 'back',
  triceps: 'arms',
  'upper-back': 'back',
};

function rolesBySlug(
  muscles: readonly StatsMuscleRole[]
): Map<MuscleSlug, 'primary' | 'secondary'> {
  const roles = new Map<MuscleSlug, 'primary' | 'secondary'>();
  for (const muscle of muscles) {
    if (!Object.prototype.hasOwnProperty.call(MUSCLE_TO_SLUGS, muscle.name)) {
      continue;
    }

    for (const slug of MUSCLE_TO_SLUGS[muscle.name]) {
      if (roles.get(slug) !== 'primary') {
        roles.set(slug, muscle.role);
      }
    }
  }

  return roles;
}

export function muscleGroupValuesForSet(
  muscles: readonly StatsMuscleRole[]
): Partial<Record<MuscleGroupKey, number>> {
  const values: Partial<Record<MuscleGroupKey, number>> = {};
  for (const [slug, role] of rolesBySlug(muscles)) {
    const group = SLUG_TO_MUSCLE_GROUP[slug];
    if (!group) {
      continue;
    }

    const weight = role === 'primary' ? 1 : SECONDARY_SET_WEIGHT;
    values[group] = Math.max(values[group] ?? 0, weight);
  }

  return values;
}

export function emptyMuscleGroupSets(): Record<MuscleGroupKey, number> {
  return { chest: 0, back: 0, shoulders: 0, legs: 0, arms: 0, abs: 0 };
}

export function muscleGroupSets(workouts: readonly StatsWorkout[]): Record<MuscleGroupKey, number> {
  const totals = emptyMuscleGroupSets();

  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    for (const block of workout.exercises) {
      const muscles = block.exercise.muscles ?? [];
      if (muscles.length === 0) {
        continue;
      }

      const values = muscleGroupValuesForSet(muscles);
      const groups = Object.keys(values) as MuscleGroupKey[];
      if (groups.length === 0) {
        continue;
      }

      for (const set of block.sets) {
        if (!isWorkingSet(set)) {
          continue;
        }

        for (const group of groups) {
          totals[group] += values[group] ?? 0;
        }
      }
    }
  }

  return totals;
}

export type MuscleGroupPeriodStats = {
  period: StatsPeriod;
  weeks: number;
  sets: Record<MuscleGroupKey, number>;
  weeklyAverage: Record<MuscleGroupKey, number>;
  shown: Record<MuscleGroupKey, WeeklyAverageDisplay>;
  totalSets: number;
  totalWeeklyAverage: number;
  totalShown: WeeklyAverageDisplay;
};

export const MUSCLE_SLUGS = Object.keys(SLUG_TO_MUSCLE_GROUP) as MuscleSlug[];

export function emptyMuscleSlugSets(): Record<MuscleSlug, number> {
  const sets = {} as Record<MuscleSlug, number>;
  for (const slug of MUSCLE_SLUGS) {
    sets[slug] = 0;
  }

  return sets;
}

export function muscleSlugValuesForSet(
  muscles: readonly StatsMuscleRole[]
): Partial<Record<MuscleSlug, number>> {
  const values: Partial<Record<MuscleSlug, number>> = {};
  for (const [slug, role] of rolesBySlug(muscles)) {
    values[slug] = role === 'primary' ? 1 : SECONDARY_SET_WEIGHT;
  }

  return values;
}

export function muscleSlugSets(workouts: readonly StatsWorkout[]): Record<MuscleSlug, number> {
  const totals = emptyMuscleSlugSets();

  for (const workout of workouts) {
    if (!isStrengthWorkout(workout)) {
      continue;
    }

    for (const block of workout.exercises) {
      const muscles = block.exercise.muscles ?? [];
      if (muscles.length === 0) {
        continue;
      }

      const values = muscleSlugValuesForSet(muscles);
      const slugs = Object.keys(values) as MuscleSlug[];
      if (slugs.length === 0) {
        continue;
      }

      for (const set of block.sets) {
        if (!isWorkingSet(set)) {
          continue;
        }

        for (const slug of slugs) {
          totals[slug] += values[slug] ?? 0;
        }
      }
    }
  }

  return totals;
}

export type MuscleSlugPeriodStats = {
  period: StatsPeriod;
  weeks: number;
  sets: Record<MuscleSlug, number>;
  weeklyAverage: Record<MuscleSlug, number>;
  shown: Record<MuscleSlug, WeeklyAverageDisplay>;
};

export function muscleSlugStats({
  workouts,
  period,
  today,
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
}): MuscleSlugPeriodStats {
  const range = periodRange(period, today);
  const periodWorkouts = workoutsInWindow(workouts, range.current);
  const weeks = periodWeeks({
    period,
    today,
    firstWorkoutDay: firstFinishedWorkoutDay(workouts),
  });
  const sets = muscleSlugSets(periodWorkouts);
  const weeklyAverage = emptyMuscleSlugSets();
  const shown = {} as Record<MuscleSlug, WeeklyAverageDisplay>;

  for (const slug of MUSCLE_SLUGS) {
    weeklyAverage[slug] = sets[slug] / weeks;
    shown[slug] = weeklyAverageDisplay(weeklyAverage[slug]);
  }

  return { period, weeks, sets, weeklyAverage, shown };
}

export type MuscleExerciseContribution = {
  exerciseId: string;
  exerciseName: string;
  sets: number;
};

export type MuscleExerciseBreakdown = {
  groups: Record<MuscleGroupKey, MuscleExerciseContribution[]>;
  slugs: Record<MuscleSlug, MuscleExerciseContribution[]>;
};

type ContributionAccumulator = {
  exerciseName: string;
  sets: number;
};

function addContribution(
  rows: Map<string, ContributionAccumulator>,
  exerciseId: string,
  exerciseName: string,
  sets: number
): void {
  if (sets <= 0) {
    return;
  }

  const existing = rows.get(exerciseId);
  if (existing) {
    existing.sets += sets;
    if (exerciseName && exerciseName !== exerciseId) {
      existing.exerciseName = exerciseName;
    }

    return;
  }

  rows.set(exerciseId, { exerciseName: exerciseName || exerciseId, sets });
}

function sortedContributions(
  rows: ReadonlyMap<string, ContributionAccumulator>
): MuscleExerciseContribution[] {
  return [...rows.entries()]
    .map(([exerciseId, row]) => ({
      exerciseId,
      exerciseName: row.exerciseName,
      sets: row.sets,
    }))
    .sort(
      (a, b) =>
        b.sets - a.sets ||
        a.exerciseName.localeCompare(b.exerciseName) ||
        a.exerciseId.localeCompare(b.exerciseId)
    );
}

export function muscleExerciseBreakdown({
  workouts,
  period,
  today,
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
}): MuscleExerciseBreakdown {
  const range = periodRange(period, today);
  const periodWorkouts = workoutsInWindow(workouts, range.current);
  const groupRows = {} as Record<MuscleGroupKey, Map<string, ContributionAccumulator>>;
  for (const group of MUSCLE_GROUPS) {
    groupRows[group] = new Map();
  }

  const slugRows = {} as Record<MuscleSlug, Map<string, ContributionAccumulator>>;
  for (const slug of MUSCLE_SLUGS) {
    slugRows[slug] = new Map();
  }

  for (const workout of periodWorkouts) {
    for (const block of workout.exercises) {
      const muscles = block.exercise.muscles ?? [];
      if (muscles.length === 0) {
        continue;
      }

      let workingSets = 0;
      for (const set of block.sets) {
        if (isWorkingSet(set)) {
          workingSets += 1;
        }
      }

      if (workingSets === 0) {
        continue;
      }

      const name = block.exercise.name || block.exerciseId;
      const groupValues = muscleGroupValuesForSet(muscles);
      for (const group of Object.keys(groupValues) as MuscleGroupKey[]) {
        addContribution(
          groupRows[group],
          block.exerciseId,
          name,
          (groupValues[group] ?? 0) * workingSets
        );
      }

      const slugValues = muscleSlugValuesForSet(muscles);
      for (const slug of Object.keys(slugValues) as MuscleSlug[]) {
        addContribution(
          slugRows[slug],
          block.exerciseId,
          name,
          (slugValues[slug] ?? 0) * workingSets
        );
      }
    }
  }

  const groups = {} as Record<MuscleGroupKey, MuscleExerciseContribution[]>;
  for (const group of MUSCLE_GROUPS) {
    groups[group] = sortedContributions(groupRows[group]);
  }

  const slugs = {} as Record<MuscleSlug, MuscleExerciseContribution[]>;
  for (const slug of MUSCLE_SLUGS) {
    slugs[slug] = sortedContributions(slugRows[slug]);
  }

  return { groups, slugs };
}

export function muscleGroupStats({
  workouts,
  period,
  today,
}: {
  workouts: readonly StatsWorkout[];
  period: StatsPeriod;
  today: number;
}): MuscleGroupPeriodStats {
  const range = periodRange(period, today);
  const periodWorkouts = workoutsInWindow(workouts, range.current);
  const weeks = periodWeeks({
    period,
    today,
    firstWorkoutDay: firstFinishedWorkoutDay(workouts),
  });
  const sets = muscleGroupSets(periodWorkouts);
  const weeklyAverage = emptyMuscleGroupSets();
  const shown = {} as Record<MuscleGroupKey, WeeklyAverageDisplay>;

  for (const group of MUSCLE_GROUPS) {
    weeklyAverage[group] = sets[group] / weeks;
    shown[group] = weeklyAverageDisplay(weeklyAverage[group]);
  }

  const totalSets = countWorkingSets(periodWorkouts);
  const totalWeeklyAverage = totalSets / weeks;
  return {
    period,
    weeks,
    sets,
    weeklyAverage,
    shown,
    totalSets,
    totalWeeklyAverage,
    totalShown: weeklyAverageDisplay(totalWeeklyAverage),
  };
}
