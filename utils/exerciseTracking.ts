export const EXERCISE_TRACKING_TYPES = [
  'weight_reps',
  'reps_only',
  'bodyweight_weighted',
  'bodyweight_assisted',
  'duration',
  'duration_weight',
  'distance_duration',
  'distance_weight',
] as const;

export type ExerciseTrackingType = (typeof EXERCISE_TRACKING_TYPES)[number];

export type TrackingField = 'weight' | 'reps' | 'duration' | 'distance';

const V8_FIELDS: readonly TrackingField[] = ['weight', 'reps'];

const TRACKING_FIELDS_BY_TYPE: Record<ExerciseTrackingType, readonly TrackingField[]> = {
  weight_reps: ['weight', 'reps'],
  reps_only: ['reps'],
  bodyweight_weighted: ['weight', 'reps'],
  bodyweight_assisted: ['weight', 'reps'],
  duration: ['duration'],
  duration_weight: ['duration', 'weight'],
  distance_duration: ['distance', 'duration'],
  distance_weight: ['distance', 'weight'],
};

export type TrackingValues = {
  weight?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
  repsInReserve?: number | null;
};

export type TrackingExercise = {
  id?: string;
  trackingType?: ExerciseTrackingType | string | null;
  equipmentType?: string | null;
};

export type TrackingContext = {
  bodyWeightKg?: number | null;
  countBothExerciseIds?: ReadonlySet<string>;
};

export type EffectiveLoad = {
  loadKg: number;
  missingBodyWeight: boolean;
};

export type FormulaType =
  'Epley' | 'Brzycki' | 'Lander' | 'Lombardi' | 'Mayhew' | 'OConner' | 'Wathen';

export function isExerciseTrackingType(value: unknown): value is ExerciseTrackingType {
  return EXERCISE_TRACKING_TYPES.includes(value as ExerciseTrackingType);
}

export function parseExerciseTrackingType(value: unknown): ExerciseTrackingType | null {
  return isExerciseTrackingType(value) ? value : null;
}

export function trackingFields(
  type: ExerciseTrackingType | string | null | undefined
): readonly TrackingField[] {
  const parsed = parseExerciseTrackingType(type);
  return parsed ? TRACKING_FIELDS_BY_TYPE[parsed] : V8_FIELDS;
}

export type WeightFieldKind = 'plain' | 'added' | 'assisted';

export type DistanceFieldScale = 'long' | 'short';

export function weightFieldKind(
  type: ExerciseTrackingType | string | null | undefined
): WeightFieldKind {
  const parsed = parseExerciseTrackingType(type);
  if (parsed === 'bodyweight_weighted') {
    return 'added';
  }

  if (parsed === 'bodyweight_assisted') {
    return 'assisted';
  }

  return 'plain';
}

export function distanceFieldScale(
  type: ExerciseTrackingType | string | null | undefined
): DistanceFieldScale {
  return parseExerciseTrackingType(type) === 'distance_weight' ? 'short' : 'long';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export const MAX_TRACKING_REPS = 999;

export function trackingValuesProblem(
  type: ExerciseTrackingType | string | null | undefined,
  values: TrackingValues
): TrackingField | null {
  const parsed = parseExerciseTrackingType(type);
  if (!parsed) {
    if (!isFiniteNumber(values.weight) || values.weight < 0) {
      return 'weight';
    }

    const reps = values.reps;
    if (!isFiniteNumber(reps) || !Number.isInteger(reps) || reps <= 0 || reps > MAX_TRACKING_REPS) {
      return 'reps';
    }

    return null;
  }

  for (const field of TRACKING_FIELDS_BY_TYPE[parsed]) {
    if (field === 'weight') {
      if (!isFiniteNumber(values.weight) || values.weight < 0) {
        return 'weight';
      }
    } else if (field === 'reps') {
      const reps = values.reps;
      if (
        !isFiniteNumber(reps) ||
        !Number.isInteger(reps) ||
        reps <= 0 ||
        reps > MAX_TRACKING_REPS
      ) {
        return 'reps';
      }
    } else if (field === 'duration') {
      if (!isFiniteNumber(values.durationS) || values.durationS <= 0) {
        return 'duration';
      }
    } else if (!isFiniteNumber(values.distanceM) || values.distanceM <= 0) {
      return 'distance';
    }
  }

  return null;
}

function rawNumber(value: unknown): number {
  return isFiniteNumber(value) ? value : 0;
}

function nonNegative(value: unknown): number {
  return isFiniteNumber(value) ? Math.max(0, value) : 0;
}

function hasField(field: TrackingField, values: TrackingValues): boolean {
  switch (field) {
    case 'weight':
    case 'reps':
      return true;
    case 'duration':
      return isFiniteNumber(values.durationS) && values.durationS >= 0;
    case 'distance':
      return isFiniteNumber(values.distanceM) && values.distanceM >= 0;
  }
}

export function hasTrackingValues(
  type: ExerciseTrackingType | string | null | undefined,
  values: TrackingValues
): boolean {
  const parsed = parseExerciseTrackingType(type);
  return (
    parsed !== null && TRACKING_FIELDS_BY_TYPE[parsed].every((field) => hasField(field, values))
  );
}

export function resolvedTrackingType(
  type: ExerciseTrackingType | string | null | undefined,
  values: TrackingValues
): ExerciseTrackingType | null {
  const parsed = parseExerciseTrackingType(type);
  if (!parsed) {
    return null;
  }

  return hasTrackingValues(parsed, values) ? parsed : null;
}

export function isLegacyTrackingSet(
  type: ExerciseTrackingType | string | null | undefined,
  values: TrackingValues
): boolean {
  const parsed = parseExerciseTrackingType(type);
  return parsed !== null && !hasTrackingValues(parsed, values);
}

export type TrackingSetLike = {
  trackingType?: ExerciseTrackingType | string | null;
  completionStatus?: 'planned' | 'performed' | 'skipped' | null;
  weight?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
};

export type TrackingExerciseRef = {
  id: string;
  trackingType?: ExerciseTrackingType | string | null;
  equipmentType?: string | null;
};

export function trackingValuesFromSet(set: {
  weight?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
}): TrackingValues {
  return {
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
  };
}

export function setTrackingType(set: TrackingSetLike): ExerciseTrackingType | null {
  const parsed = parseExerciseTrackingType(set.trackingType);
  if (!parsed) {
    return null;
  }

  if (set.completionStatus === 'planned' || set.completionStatus === 'skipped') {
    return parsed;
  }

  return hasTrackingValues(parsed, trackingValuesFromSet(set)) ? parsed : null;
}

export function enrichSetsWithExerciseTracking<T extends { exerciseId?: string }>(
  sets: readonly T[],
  exercises: readonly TrackingExerciseRef[]
): (T & { equipmentType?: string | null; trackingType: ExerciseTrackingType | null })[] {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  return sets.map((set) => {
    const exercise = set.exerciseId ? byId.get(set.exerciseId) : undefined;
    return {
      ...set,
      equipmentType: exercise?.equipmentType,
      trackingType: parseExerciseTrackingType(exercise?.trackingType),
    };
  });
}

export function isTimeOrDistanceTrackingType(
  type: ExerciseTrackingType | string | null | undefined
): boolean {
  const parsed = parseExerciseTrackingType(type);
  return (
    parsed === 'duration' ||
    parsed === 'duration_weight' ||
    parsed === 'distance_duration' ||
    parsed === 'distance_weight'
  );
}

export function supportsProgression(
  type: ExerciseTrackingType | string | null | undefined
): boolean {
  const parsed = parseExerciseTrackingType(type);
  return (
    parsed === null ||
    parsed === 'weight_reps' ||
    parsed === 'reps_only' ||
    parsed === 'bodyweight_weighted'
  );
}

export function isAssistedTrackingType(
  type: ExerciseTrackingType | string | null | undefined
): boolean {
  return parseExerciseTrackingType(type) === 'bodyweight_assisted';
}

function bodyWeight(context: TrackingContext): { known: boolean; raw: number; value: number } {
  const raw = isFiniteNumber(context.bodyWeightKg) ? context.bodyWeightKg : 0;
  const known = raw > 0;
  return { known, raw, value: known ? raw : 0 };
}

export function effectiveLoadKg(
  exercise: TrackingExercise,
  values: TrackingValues,
  context: TrackingContext = {}
): EffectiveLoad {
  const resolved = resolvedTrackingType(exercise.trackingType, values);
  const bw = bodyWeight(context);

  if (resolved === null) {
    const addsBodyWeight = exercise.equipmentType === 'bodyweight';
    return {
      loadKg: rawNumber(values.weight) + (addsBodyWeight ? bw.raw : 0),
      missingBodyWeight: addsBodyWeight && !bw.known,
    };
  }

  switch (resolved) {
    case 'weight_reps':
      return { loadKg: rawNumber(values.weight), missingBodyWeight: false };
    case 'reps_only':
      return { loadKg: bw.value, missingBodyWeight: !bw.known };
    case 'bodyweight_weighted':
      return {
        loadKg: bw.value + nonNegative(values.weight),
        missingBodyWeight: !bw.known,
      };
    case 'bodyweight_assisted':
      return {
        loadKg: bw.known ? Math.max(0, bw.value - nonNegative(values.weight)) : 0,
        missingBodyWeight: !bw.known,
      };
    case 'duration':
    case 'distance_duration':
      return { loadKg: 0, missingBodyWeight: false };
    case 'duration_weight':
    case 'distance_weight':
      return { loadKg: rawNumber(values.weight), missingBodyWeight: false };
  }
}

export function supportsCountBothDumbbells(exercise: TrackingExercise): boolean {
  if (exercise.equipmentType !== 'dumbbell' && exercise.equipmentType !== 'kettlebell') {
    return false;
  }

  if (exercise.trackingType == null) {
    return true;
  }

  return parseExerciseTrackingType(exercise.trackingType) === 'weight_reps';
}

export function countBothVolumeMultiplier(
  exercise: TrackingExercise,
  countBoth: boolean | undefined
): number {
  return countBoth === true && supportsCountBothDumbbells(exercise) ? 2 : 1;
}

export function liveVolumeKg(
  exercise: TrackingExercise,
  values: TrackingValues,
  context: TrackingContext = {}
): number {
  const resolved = resolvedTrackingType(exercise.trackingType, values);
  if (resolved !== null && isTimeOrDistanceTrackingType(resolved)) {
    return 0;
  }

  const reps = rawNumber(values.reps);
  if (resolved === null) {
    return rawNumber(values.weight) * reps;
  }

  return effectiveLoadKg(exercise, values, context).loadKg * reps;
}

export function storedVolumeKg(
  exercise: TrackingExercise,
  values: TrackingValues,
  context: TrackingContext = {}
): number {
  const resolved = resolvedTrackingType(exercise.trackingType, values);
  if (resolved !== null && isTimeOrDistanceTrackingType(resolved)) {
    return 0;
  }

  const load = effectiveLoadKg(exercise, values, context).loadKg;
  const reps = rawNumber(values.reps);
  const rir = values.repsInReserve ?? 0;
  return calculateAverage1RM(load, reps, rir);
}

export function estimated1RMKg(
  exercise: TrackingExercise,
  values: TrackingValues,
  context: TrackingContext = {}
): number {
  return storedVolumeKg(exercise, values, context);
}

export function recordWeightKg(
  exercise: TrackingExercise,
  values: TrackingValues,
  context: TrackingContext = {}
): number {
  const resolved = resolvedTrackingType(exercise.trackingType, values);
  if (resolved === null) {
    return rawNumber(values.weight);
  }

  switch (resolved) {
    case 'weight_reps':
    case 'duration_weight':
    case 'distance_weight':
      return rawNumber(values.weight);
    case 'reps_only':
    case 'bodyweight_weighted':
    case 'bodyweight_assisted':
      return effectiveLoadKg(exercise, values, context).loadKg;
    case 'duration':
    case 'distance_duration':
      return 0;
  }
}

function compareNumbers(a: number, b: number): number {
  if (a === b) {
    return 0;
  }

  return a > b ? 1 : -1;
}

function durationOf(values: TrackingValues): number {
  return nonNegative(values.durationS);
}

function distanceOf(values: TrackingValues): number {
  return nonNegative(values.distanceM);
}

export function compareTrackingSets(
  exercise: TrackingExercise,
  a: TrackingValues,
  b: TrackingValues,
  context: TrackingContext = {}
): number {
  const resolved = resolvedTrackingType(exercise.trackingType, a);
  const resolvedB = resolvedTrackingType(exercise.trackingType, b);
  if (resolved !== resolvedB) {
    return resolved === null
      ? compareV8Sets(a, b)
      : compareExplicitSets(exercise, resolved!, a, b, context);
  }

  if (resolved === null) {
    return compareV8Sets(a, b);
  }

  return compareExplicitSets(exercise, resolved, a, b, context);
}

function compareV8Sets(a: TrackingValues, b: TrackingValues): number {
  return (
    compareNumbers(rawNumber(a.weight), rawNumber(b.weight)) ||
    compareNumbers(rawNumber(a.reps), rawNumber(b.reps))
  );
}

function compareExplicitSets(
  exercise: TrackingExercise,
  resolved: ExerciseTrackingType,
  a: TrackingValues,
  b: TrackingValues,
  context: TrackingContext
): number {
  switch (resolved) {
    case 'weight_reps':
      return (
        compareNumbers(rawNumber(a.weight), rawNumber(b.weight)) ||
        compareNumbers(rawNumber(a.reps), rawNumber(b.reps))
      );
    case 'reps_only':
      return (
        compareNumbers(
          effectiveLoadKg(exercise, a, context).loadKg,
          effectiveLoadKg(exercise, b, context).loadKg
        ) || compareNumbers(rawNumber(a.reps), rawNumber(b.reps))
      );
    case 'bodyweight_weighted':
      return (
        compareNumbers(
          effectiveLoadKg(exercise, a, context).loadKg,
          effectiveLoadKg(exercise, b, context).loadKg
        ) || compareNumbers(rawNumber(a.reps), rawNumber(b.reps))
      );
    case 'bodyweight_assisted':
      return (
        compareNumbers(
          effectiveLoadKg(exercise, a, context).loadKg,
          effectiveLoadKg(exercise, b, context).loadKg
        ) ||
        compareNumbers(nonNegative(b.weight), nonNegative(a.weight)) ||
        compareNumbers(rawNumber(a.reps), rawNumber(b.reps))
      );
    case 'duration':
      return compareNumbers(durationOf(a), durationOf(b));
    case 'duration_weight':
      return (
        compareNumbers(durationOf(a), durationOf(b)) ||
        compareNumbers(rawNumber(a.weight), rawNumber(b.weight))
      );
    case 'distance_duration':
      return (
        compareNumbers(distanceOf(a), distanceOf(b)) || compareNumbers(durationOf(a), durationOf(b))
      );
    case 'distance_weight':
      return (
        compareNumbers(distanceOf(a), distanceOf(b)) ||
        compareNumbers(rawNumber(a.weight), rawNumber(b.weight))
      );
  }
}

export function calculateAverage1RM(weight: number, reps: number, rir: number = 0): number {
  const formulas: FormulaType[] = [
    'Epley',
    'Brzycki',
    'Lander',
    'Lombardi',
    'Mayhew',
    'OConner',
    'Wathen',
  ];

  let total1RM = 0;
  let validFormulas = 0;

  formulas.forEach((formula) => {
    const oneRM = calculate1RM(weight, reps, formula, rir);
    if (oneRM !== null && Number.isFinite(oneRM) && oneRM > 0) {
      total1RM += oneRM;
      validFormulas++;
    }
  });

  return validFormulas > 0 ? total1RM / validFormulas : 0;
}

export function calculate1RM(
  weight: number,
  reps: number,
  formula: FormulaType,
  rir: number = 0
): number | null {
  const adjustedReps = reps + rir;

  try {
    switch (formula) {
      case 'Brzycki': {
        const denominator = 1.0278 - 0.0278 * adjustedReps;
        if (denominator <= 0) {
          return null;
        }

        return weight / denominator;
      }

      case 'Epley': {
        return weight * (1 + adjustedReps / 30);
      }

      case 'Lander': {
        const denominator = 1.013 - 0.0267123 * adjustedReps;
        if (denominator <= 0) {
          return null;
        }

        return weight / denominator;
      }

      case 'Lombardi': {
        return weight * Math.pow(adjustedReps, 0.1);
      }

      case 'Mayhew': {
        return weight / (0.522 + 0.419 * Math.exp(-0.055 * adjustedReps));
      }

      case 'OConner': {
        return weight * (1 + 0.025 * adjustedReps);
      }

      case 'Wathen': {
        return weight / (0.488 + 0.539 * Math.exp(-0.035 * adjustedReps));
      }

      default: {
        return null;
      }
    }
  } catch {
    return null;
  }
}
