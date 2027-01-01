import type { Units } from '@/constants/settings';
import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import type { CoachSnapshotInput } from '@/utils/coachSnapshot';
import { trainingWeekLine } from '@/utils/coachSnapshot';
import { parseExerciseTrackingType, trackingFields } from '@/utils/exerciseTracking';
import { coachRules } from '@/utils/rules/coach';
import { formatTrackingDistance, formatTrackingDurationClock } from '@/utils/trackingFormat';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';

export const PLAN_EXERCISE_LIMIT = coachRules.retrieval.planExercises;

export type PlanStatus = 'planned' | 'done' | 'next' | 'suggested';

export type PlanExercise = {
  name: string;
  sets: number;
  repsMin: number | null;
  repsMax: number | null;
  weightKg: number | null;
  trackingType?: string | null;
  durationMinS?: number | null;
  durationMaxS?: number | null;
  distanceMinM?: number | null;
  distanceMaxM?: number | null;
};

export type PlanWorkout = {
  name: string;
  status: PlanStatus;
  planName: string | null;
  exercises: PlanExercise[];
};

export type PlanInput = {
  day: Date;
  units: Units;
  workout: PlanWorkout | null;
  trainingWeek: CoachSnapshotInput['trainingWeek'];
};

function heading(day: Date): string {
  return `Workout plan for ${coachDayLabel(day)}, from the app (facts only):`;
}

function statusLine(workout: PlanWorkout, day: Date): string {
  const label = coachDayLabel(day);
  switch (workout.status) {
    case 'planned':
      return `- Scheduled workout on ${label}: "${workout.name}", not done yet.`;
    case 'done':
      return `- Scheduled workout on ${label}: "${workout.name}", already done.`;
    case 'next':
      return `- Next workout in their plan: "${workout.name}" (not tied to a day).`;
    case 'suggested':
      return `- Suggested by rotation, not in their plan: "${workout.name}".`;
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function repsText(min: number | null, max: number | null): string {
  if (min === null || max === null) {
    return '';
  }

  return min === max ? ` of ${min}` : ` of ${min}-${max}`;
}

function durationRangeText(min: number | null | undefined, max: number | null | undefined): string {
  if (min == null && max == null) {
    return '';
  }

  const low = min ?? max ?? 0;
  const high = max ?? min ?? 0;
  return low === high
    ? ` of ${formatTrackingDurationClock(low)}`
    : ` of ${formatTrackingDurationClock(low)}-${formatTrackingDurationClock(high)}`;
}

function distanceRangeText(
  type: string,
  min: number | null | undefined,
  max: number | null | undefined,
  units: Units
): string {
  if (min == null && max == null) {
    return '';
  }

  const low = min ?? max ?? 0;
  const high = max ?? min ?? 0;
  return low === high
    ? ` of ${formatTrackingDistance(type, low, units, 'en-US')}`
    : ` of ${formatTrackingDistance(type, low, units, 'en-US')}-${formatTrackingDistance(type, high, units, 'en-US')}`;
}

function exerciseLine(exercise: PlanExercise, units: Units): string {
  const sets = exercise.sets === 1 ? '1 set' : `${exercise.sets} sets`;
  const parsed = parseExerciseTrackingType(exercise.trackingType);
  const fields = parsed ? trackingFields(parsed) : null;
  let measure = repsText(exercise.repsMin, exercise.repsMax);
  if (fields?.includes('distance')) {
    const distance = distanceRangeText(
      exercise.trackingType ?? '',
      exercise.distanceMinM,
      exercise.distanceMaxM,
      units
    );
    if (distance) {
      measure = distance;
    }
  }

  if (fields?.includes('duration')) {
    const duration = durationRangeText(exercise.durationMinS, exercise.durationMaxS);
    if (duration) {
      measure = measure ? `${measure} ${duration.trim().replace(/^of /, 'for ')}` : duration;
    }
  }

  const load =
    exercise.weightKg === null
      ? ''
      : ` at ${round1(kgToDisplay(exercise.weightKg, units))} ${getWeightUnit(units)}`;

  return `- Planned exercise: ${exercise.name}, ${sets}${measure}${load}.`;
}

function longLines(workout: PlanWorkout, units: Units): string[] {
  const exercises = workout.exercises.slice(0, PLAN_EXERCISE_LIMIT);
  const hidden = workout.exercises.length - exercises.length;
  const lines = workout.planName ? [`- Plan: "${workout.planName}".`] : [];
  lines.push(...exercises.map((exercise) => exerciseLine(exercise, units)));
  if (hidden > 0) {
    lines.push(`- ${hidden} more planned exercises not listed.`);
  }

  return lines;
}

export function formatPlan(input: PlanInput): ContextText | null {
  const { workout } = input;
  if (!workout) {
    return null;
  }

  const head = heading(input.day);
  const status = statusLine(workout, input.day);
  const short = [head, status].join('\n');

  const trainingWeek = trainingWeekLine(input.trainingWeek);

  const long = [
    head,
    status,
    ...longLines(workout, input.units),
    ...(trainingWeek ? [trainingWeek] : []),
  ].join('\n');

  return { short, long };
}
