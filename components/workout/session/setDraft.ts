import type { Units } from '@/constants/settings';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import type { SessionSetValues } from '@/database/services/WorkoutSessionService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import {
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  setTrackingType,
  type TrackingField,
  trackingFields,
} from '@/utils/exerciseTracking';
import { displayWeightKgNumeric } from '@/utils/formatDisplayWeight';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  parseStrictLocalizedNumber,
} from '@/utils/localizedDecimalInput';
import { RPE_AT_FAILURE } from '@/utils/setEffort';
import { parseSetPrescription, type PreviousSet } from '@/utils/setPrescription';
import {
  formatTrackingDurationClock,
  parseTrackingDistanceInput,
  parseTrackingDurationClock,
  trackingDistanceInput,
} from '@/utils/trackingFormat';
import { displayToKg } from '@/utils/unitConversion';
import { FAILURE_SET_TYPE, isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

const formatInput = (value: number, locale: string, maximumFractionDigits: number) =>
  new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits }).format(value);

export function draftFromSet(
  set: EnrichedWorkoutLogSet,
  units: Units,
  locale: string,
  distanceUnits: Units = units
): SessionDraft {
  const autoFailureRir =
    set.setType === FAILURE_SET_TYPE &&
    set.repsInReserve === 0 &&
    parseSetPrescription(set.prescriptionJson)?.failureRir === true;
  const rated =
    !autoFailureRir && (set.rirRecorded || (set.rirRecorded == null && isPerformedWorkoutSet(set)));
  const type = setTrackingType(set);
  const fields = trackingFields(type);
  return {
    weight: formatInput(displayWeightKgNumeric(set.weight, units), locale, 2),
    reps: String(set.reps),
    ...(type && fields.includes('duration')
      ? { duration: set.durationS != null ? formatTrackingDurationClock(set.durationS) : '' }
      : {}),
    ...(type && fields.includes('distance')
      ? {
          distance:
            set.distanceM != null
              ? trackingDistanceInput(type, set.distanceM, distanceUnits, locale)
              : '',
        }
      : {}),
    rir: rated ? String(set.repsInReserve) : '',
    rpe: set.difficultyLevel ? String(set.difficultyLevel) : '',
    partials: String(set.partials ?? 0),
  };
}

export function draftFromPrevious(
  current: SessionDraft,
  previous: PreviousSet,
  units: Units,
  locale: string,
  trackingType?: ExerciseTrackingType | string | null,
  distanceUnits: Units = units
): SessionDraft {
  const parsed = parseExerciseTrackingType(trackingType);
  return {
    ...current,
    weight: formatInput(displayWeightKgNumeric(previous.weightKg, units), locale, 2),
    reps: String(previous.reps),
    ...(parsed && previous.durationS != null
      ? { duration: formatTrackingDurationClock(previous.durationS) }
      : {}),
    ...(parsed && previous.distanceM != null
      ? {
          distance: trackingDistanceInput(parsed, previous.distanceM, distanceUnits, locale),
        }
      : {}),
  };
}

export function liveWeightKg(
  set: EnrichedWorkoutLogSet,
  draft: Partial<SessionDraft> | undefined,
  units: Units,
  locale: string
): number {
  const typed = draft?.weight;
  if (typed === undefined || !typed.trim()) {
    return set.weight;
  }

  const parsed = parseLocalizedDecimalString(
    typed,
    getDecimalSeparator(draft?.weightLocale ?? locale)
  );
  return Number.isFinite(parsed) ? displayToKg(parsed, draft?.weightUnits ?? units) : set.weight;
}

export function stampWeightPatch(
  patch: Partial<SessionDraft>,
  units: Units,
  locale: string,
  distanceUnits: Units = units
): Partial<SessionDraft> {
  const withDistance =
    patch.distance === undefined ? patch : { ...patch, distanceUnits, distanceLocale: locale };
  return withDistance.weight === undefined
    ? withDistance
    : { ...withDistance, weightUnits: units, weightLocale: locale };
}

export function reconcileDistanceDraft(
  draft: Partial<SessionDraft> | undefined,
  units: Units,
  locale: string,
  trackingType?: ExerciseTrackingType | string | null
): Partial<SessionDraft> | null {
  if (
    !draft?.distance?.trim() ||
    !draft.distanceUnits ||
    !draft.distanceLocale ||
    (draft.distanceUnits === units && draft.distanceLocale === locale)
  ) {
    return null;
  }

  const meters = parseTrackingDistanceInput(
    trackingType,
    draft.distance,
    draft.distanceUnits,
    draft.distanceLocale
  );
  if (meters === null) {
    return { distance: '', distanceUnits: units, distanceLocale: locale };
  }

  return {
    distance: trackingDistanceInput(trackingType, meters, units, locale),
    distanceUnits: units,
    distanceLocale: locale,
  };
}

export function reconcileWeightDraft(
  draft: Partial<SessionDraft> | undefined,
  units: Units,
  locale: string
): Partial<SessionDraft> | null {
  if (
    !draft?.weight?.trim() ||
    !draft.weightUnits ||
    !draft.weightLocale ||
    (draft.weightUnits === units && draft.weightLocale === locale)
  ) {
    return null;
  }

  const parsed = parseLocalizedDecimalString(draft.weight, getDecimalSeparator(draft.weightLocale));
  if (!Number.isFinite(parsed)) {
    return { weight: '', weightUnits: units, weightLocale: locale };
  }

  const kg = displayToKg(parsed, draft.weightUnits);
  return {
    weight: formatInput(displayWeightKgNumeric(kg, units), locale, 2),
    weightUnits: units,
    weightLocale: locale,
  };
}

const strictNumber = (text: string | undefined, locale: string) =>
  parseStrictLocalizedNumber(text, getDecimalSeparator(locale));

export type EffortDraftField = 'rir' | 'rpe' | 'partials';

export type SetDraftField = TrackingField | EffortDraftField;

export const EFFORT_RANGE = {
  rir: { min: 0, max: 9 },
  rpe: { min: 1, max: 10 },
} as const;

const MAX_SET_REPS = 999;

function draftValuesProblem(
  draft: SessionDraft,
  locale: string,
  type: ExerciseTrackingType | string | null | undefined
): TrackingField | null {
  const parsed = parseExerciseTrackingType(type);
  if (!parsed) {
    if (strictNumber(draft.weight, locale) == null) {
      return 'weight';
    }

    const reps = strictNumber(draft.reps, locale);
    if (reps == null || !Number.isInteger(reps) || reps <= 0 || reps > MAX_SET_REPS) {
      return 'reps';
    }

    return null;
  }

  for (const field of trackingFields(parsed)) {
    if (field === 'weight') {
      if (strictNumber(draft.weight, locale) == null) {
        return 'weight';
      }
    } else if (field === 'reps') {
      const reps = strictNumber(draft.reps, locale);
      if (reps == null || !Number.isInteger(reps) || reps <= 0 || reps > MAX_SET_REPS) {
        return 'reps';
      }
    } else if (field === 'duration') {
      const duration = parseTrackingDurationClock(draft.duration);
      if (duration == null || duration <= 0) {
        return 'duration';
      }
    } else {
      const distance = strictNumber(draft.distance, locale);
      if (distance == null || distance <= 0) {
        return 'distance';
      }
    }
  }

  return null;
}

export function setDraftProblem(
  draft: SessionDraft,
  locale: string,
  trackingType?: ExerciseTrackingType | string | null
): SetDraftField | null {
  const problem = draftValuesProblem(draft, locale, trackingType);
  if (problem) {
    return problem;
  }

  return effortDraftProblems(draft, locale)[0] ?? null;
}

export function effortDraftProblems(draft: SessionDraft, locale: string): EffortDraftField[] {
  const problems: EffortDraftField[] = [];
  const outside = (text: string | undefined, min: number, max: number, integer = false) => {
    if (!text?.trim()) {
      return false;
    }

    const value = strictNumber(text, locale);
    return value == null || value < min || value > max || (integer && !Number.isInteger(value));
  };

  if (outside(draft.rir, EFFORT_RANGE.rir.min, EFFORT_RANGE.rir.max)) {
    problems.push('rir');
  }

  if (outside(draft.rpe, EFFORT_RANGE.rpe.min, EFFORT_RANGE.rpe.max)) {
    problems.push('rpe');
  }

  if (outside(draft.partials, 0, MAX_SET_REPS, true)) {
    problems.push('partials');
  }

  return problems;
}

export function linkEffortPatch(
  patch: Partial<SessionDraft>,
  locale: string
): Partial<SessionDraft> {
  const counterpart = (text: string, min: number): string | null => {
    if (!text.trim()) {
      return '';
    }

    const value = strictNumber(text, locale);
    if (value == null || value > RPE_AT_FAILURE) {
      return null;
    }

    return formatInput(Math.max(min, RPE_AT_FAILURE - value), locale, 1);
  };

  if (patch.rir !== undefined && patch.rpe === undefined) {
    const rpe = counterpart(patch.rir, 1);
    return rpe == null ? patch : { ...patch, rpe };
  }

  if (patch.rpe !== undefined && patch.rir === undefined) {
    const rir = counterpart(patch.rpe, 0);
    return rir == null ? patch : { ...patch, rir };
  }

  return patch;
}

export function valuesFromDraft(
  draft: SessionDraft,
  units: Units,
  locale: string,
  manual: boolean,
  trackingType?: ExerciseTrackingType | string | null,
  distanceUnits: Units = units
): SessionSetValues {
  const separator = getDecimalSeparator(locale);
  const parse = (value?: string) => parseLocalizedDecimalString(value ?? '', separator);
  const difficultyLevel = draft.rpe?.trim() ? parse(draft.rpe) : undefined;
  let repsInReserve: number | undefined;
  if (draft.rir?.trim()) {
    repsInReserve = parse(draft.rir);
  } else if (difficultyLevel != null && Number.isFinite(difficultyLevel)) {
    repsInReserve = Math.max(0, RPE_AT_FAILURE - difficultyLevel);
  }

  const parsedType = parseExerciseTrackingType(trackingType);
  const fields = parsedType ? trackingFields(parsedType) : null;
  let weight = displayToKg(parse(draft.weight), units);
  let reps = Number(draft.reps);
  if (fields) {
    weight = fields.includes('weight') ? weight : 0;
    reps = fields.includes('reps') ? Number(draft.reps) || 0 : 0;
  }

  const values: SessionSetValues = {
    weight,
    reps,
    partials: Number(draft.partials || 0),
    repsInReserve,
    difficultyLevel,
    manual,
  };

  if (parsedType && fields) {
    values.durationS = fields.includes('duration')
      ? (parseTrackingDurationClock(draft.duration) ?? 0)
      : 0;
    values.distanceM = fields.includes('distance')
      ? (parseTrackingDistanceInput(parsedType, draft.distance, distanceUnits, locale) ?? 0)
      : 0;
  }

  return values;
}

export function stepInput(
  value: string,
  delta: number,
  locale: string,
  fractionDigits: number
): string {
  const current = parseLocalizedDecimalString(value, getDecimalSeparator(locale));
  const next = Math.max(0, (Number.isFinite(current) ? current : 0) + delta);
  const factor = 10 ** fractionDigits;
  return formatInput(Math.round(next * factor) / factor, locale, fractionDigits);
}
