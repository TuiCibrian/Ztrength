import type { Units } from '@/constants/settings';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import {
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  type TrackingField,
  trackingFields,
  type TrackingValues,
  trackingValuesProblem,
} from '@/utils/exerciseTracking';
import { getTimezoneAt } from '@/utils/timezone';
import {
  formatTrackingDurationClock,
  parseTrackingDistanceInput,
  parseTrackingDurationClock,
  trackingDistanceInput,
} from '@/utils/trackingFormat';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

export type PastWorkoutWindow = {
  startedAt: number;
  completedAt: number;
  timezone: string;
};

export type PastWorkoutDraftSet = {
  key: string;
  weightKg: number;
  reps: number;
  partials: number;
  restTimeAfter: number;
  repsInReserve: number;
  rirRecorded: boolean;
  durationS?: number;
  distanceM?: number;
  setType: string;
  setNote?: string;
};

export type PastWorkoutDraftExercise = {
  key: string;
  exerciseId: string;
  name: string;
  trackingType: ExerciseTrackingType | null;
  equipmentType?: string | null;
  notes?: string;
  groupId?: string;
  templateExerciseId?: string;
  sets: PastWorkoutDraftSet[];
};

export type PastWorkoutDraft = {
  source: 'scratch' | 'routine' | 'workout';
  sourceId?: string;
  workoutName: string;
  templateId?: string;
  type: string;
  icon?: string;
  exercises: PastWorkoutDraftExercise[];
};

export type PastWorkoutEditorSet = {
  id: string;
  weight: number;
  reps: number;
  partialReps: number;
  rest: number;
  repsInReserve: number;
  rirRecorded?: boolean;
  isPR?: boolean;
  durationText?: string;
  distanceText?: string;
  legacyTracking?: boolean;
  setType?: string;
  setNote?: string;
};

export type PastWorkoutTimeInput = {
  day: Date;
  startMinutes: number;
  durationMinutes: number;
};

export const PAST_WORKOUT_FALLBACK_START_MINUTES = 18 * 60;

export function usualStartMinutesFromTimestamp(startedAt: number | null | undefined): number {
  if (startedAt == null || !Number.isFinite(startedAt)) {
    return PAST_WORKOUT_FALLBACK_START_MINUTES;
  }

  const date = new Date(startedAt);
  if (Number.isNaN(date.getTime())) {
    return PAST_WORKOUT_FALLBACK_START_MINUTES;
  }

  return date.getHours() * 60;
}

export function defaultPastWorkoutTiming(input: {
  day: Date;
  now: Date;
  usualStartMinutes: number | null;
  defaultDurationMinutes: number;
}): { startMinutes: number; durationMinutes: number } {
  const { day, now, defaultDurationMinutes } = input;
  const start =
    input.usualStartMinutes != null &&
    Number.isInteger(input.usualStartMinutes) &&
    input.usualStartMinutes >= 0 &&
    input.usualStartMinutes < 1440
      ? input.usualStartMinutes
      : PAST_WORKOUT_FALLBACK_START_MINUTES;
  if (formatLocalCalendarDayIso(day) !== formatLocalCalendarDayIso(now)) {
    return { startMinutes: start, durationMinutes: defaultDurationMinutes };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (start + defaultDurationMinutes <= nowMinutes) {
    return { startMinutes: start, durationMinutes: defaultDurationMinutes };
  }

  const startMinutes = Math.max(0, nowMinutes - defaultDurationMinutes);
  const durationMinutes = Math.min(defaultDurationMinutes, nowMinutes - startMinutes);
  return { startMinutes, durationMinutes: Math.max(1, durationMinutes) };
}

export function buildPastWorkoutWindow(
  day: Date,
  startMinutes: number,
  durationMinutes: number
): PastWorkoutWindow | null {
  if (!Number.isFinite(day.getTime())) {
    return null;
  }

  if (!Number.isInteger(startMinutes) || startMinutes < 0 || startMinutes >= 1440) {
    return null;
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return null;
  }

  const hours = Math.floor(startMinutes / 60);
  const minutes = startMinutes % 60;
  const startedAt = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minutes,
    0,
    0
  ).getTime();
  const completedAt = startedAt + durationMinutes * 60_000;
  return { startedAt, completedAt, timezone: getTimezoneAt(startedAt) };
}

export function isPastWorkoutInFuture(window: PastWorkoutWindow, now: number): boolean {
  return window.startedAt > now || window.completedAt > now;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function pastWorkoutOverlapsActive(
  window: PastWorkoutWindow,
  activeStartedAt: number | null,
  now: number
): boolean {
  if (activeStartedAt === null) {
    return false;
  }

  return intervalsOverlap(
    window.startedAt,
    window.completedAt,
    activeStartedAt,
    Math.max(now, activeStartedAt)
  );
}

export function pastWorkoutOverlapsWorkout(
  window: PastWorkoutWindow,
  other: { startedAt: number; completedAt?: number | null }
): boolean {
  if (typeof other.completedAt !== 'number') {
    return false;
  }

  return intervalsOverlap(window.startedAt, window.completedAt, other.startedAt, other.completedAt);
}

export function draftSetToEditorSet(
  set: PastWorkoutDraftSet,
  trackingType: ExerciseTrackingType | null,
  units: Units,
  distanceUnits: Units,
  locale: string
): PastWorkoutEditorSet {
  const fields = trackingFields(trackingType);
  return {
    id: set.key,
    weight: kgToDisplay(set.weightKg, units),
    reps: set.reps,
    partialReps: set.partials,
    rest: set.restTimeAfter,
    repsInReserve: set.repsInReserve,
    rirRecorded: set.rirRecorded,
    ...(fields.includes('duration')
      ? {
          durationText: set.durationS != null ? formatTrackingDurationClock(set.durationS) : '',
        }
      : {}),
    ...(fields.includes('distance')
      ? {
          distanceText:
            set.distanceM != null
              ? trackingDistanceInput(trackingType, set.distanceM, distanceUnits, locale)
              : '',
        }
      : {}),
    setType: set.setType,
    ...(set.setNote ? { setNote: set.setNote } : {}),
  };
}

export function editorSetToDraftSet(
  item: PastWorkoutEditorSet,
  trackingType: ExerciseTrackingType | null,
  units: Units,
  distanceUnits: Units,
  locale: string
): PastWorkoutDraftSet {
  const fields = trackingFields(trackingType);
  const durationS =
    fields.includes('duration') && item.durationText?.trim()
      ? (parseTrackingDurationClock(item.durationText) ?? undefined)
      : undefined;
  const distanceM =
    fields.includes('distance') && item.distanceText?.trim()
      ? (parseTrackingDistanceInput(trackingType, item.distanceText, distanceUnits, locale) ??
        undefined)
      : undefined;
  let rirRecorded = item.repsInReserve > 0;
  if (item.rirRecorded === true) {
    rirRecorded = true;
  } else if (item.rirRecorded === false) {
    rirRecorded = false;
  }

  return {
    key: item.id,
    weightKg: fields.includes('weight') ? Math.max(0, displayToKg(item.weight, units)) : 0,
    reps: fields.includes('reps') ? Math.max(0, item.reps) : 0,
    partials: fields.includes('reps') ? Math.max(0, item.partialReps) : 0,
    restTimeAfter: Math.max(0, item.rest),
    repsInReserve: Math.max(0, item.repsInReserve),
    rirRecorded,
    ...(fields.includes('duration') ? { durationS } : {}),
    ...(fields.includes('distance') ? { distanceM } : {}),
    setType: item.setType ?? 'normal',
    ...(item.setNote ? { setNote: item.setNote } : {}),
  };
}

export function pastWorkoutSetTrackingValues(
  set: Pick<PastWorkoutDraftSet, 'weightKg' | 'reps' | 'durationS' | 'distanceM'>,
  trackingType: ExerciseTrackingType | null
): TrackingValues {
  const fields = trackingFields(trackingType);
  return {
    weight: fields.includes('weight') ? set.weightKg : 0,
    reps: fields.includes('reps') ? set.reps : 0,
    durationS: fields.includes('duration') ? set.durationS : undefined,
    distanceM: fields.includes('distance') ? set.distanceM : undefined,
  };
}

export function pastWorkoutSetProblem(
  set: Pick<PastWorkoutDraftSet, 'weightKg' | 'reps' | 'durationS' | 'distanceM'>,
  trackingType: ExerciseTrackingType | null
): TrackingField | null {
  return trackingValuesProblem(trackingType, pastWorkoutSetTrackingValues(set, trackingType));
}

export function pastWorkoutExerciseHasValidSets(exercise: PastWorkoutDraftExercise): boolean {
  return (
    exercise.sets.length > 0 &&
    exercise.sets.every((set) => pastWorkoutSetProblem(set, exercise.trackingType) === null)
  );
}

export function pastWorkoutDraftIsSaveable(
  exercises: readonly PastWorkoutDraftExercise[]
): boolean {
  const used = exercises.filter((exercise) => exercise.sets.length > 0);
  return used.length > 0 && used.every(pastWorkoutExerciseHasValidSets);
}

export function pastWorkoutTrackingType(
  value: ExerciseTrackingType | string | null | undefined
): ExerciseTrackingType | null {
  return parseExerciseTrackingType(value);
}
