import {
  estimated1RMKg,
  type ExerciseTrackingType,
  liveVolumeKg,
  parseExerciseTrackingType,
  recordWeightKg,
  resolvedTrackingType,
  trackingFields,
  type TrackingValues,
} from './exerciseTracking';
import { calculateTrackedSetVolume, type ExerciseVolumeData } from './workoutCalculator';
import { isWarmupSet } from './workoutSetCompletion';

export type RecordKind =
  'weight' | 'least_help' | 'one_rep_max' | 'volume' | 'reps' | 'distance' | 'duration';

export const RECORD_KIND_PRIORITY: readonly RecordKind[] = [
  'weight',
  'least_help',
  'reps',
  'one_rep_max',
  'volume',
  'distance',
  'duration',
];

export type RecordSetValues = {
  weight?: number | null;
  reps?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
  repsInReserve?: number | null;
  setType?: string | null;
  completionStatus?: string | null;
};

export type RecordSetInput = RecordSetValues & {
  id: string;
  setOrder?: number | null;
  createdAt?: number | null;
  workoutStartedAt?: number | null;
};

export type RecordExercise = {
  trackingType?: ExerciseTrackingType | string | null;
  equipmentType?: string | null;
};

export type RecordContext = {
  bodyWeightKg?: number | null;
};

export type SetRecord = {
  setId: string;
  kind: RecordKind;
  kinds: RecordKind[];
  typedValue: number;
  previousValue: number;
  newSet: RecordSetValues;
  previousSet: RecordSetValues;
  previousDate: number | null;
  trackingType: ExerciseTrackingType | null;
};

export type PersonalRecord = {
  exerciseId: string;
  exerciseName: string;
  previousBest: {
    weight: number;
    reps: number;
    volume: number;
    date: number;
    durationS?: number;
    distanceM?: number;
  };
  newRecord: {
    weight: number;
    reps: number;
    volume: number;
    durationS?: number;
    distanceM?: number;
  };
  type: RecordKind;
  setId?: string;
  trackingType?: ExerciseTrackingType | null;
};

type Metric = {
  kind: RecordKind;
  score: number;
  typed: number;
};

type SetMetrics = {
  type: ExerciseTrackingType | null;
  metrics: Metric[];
};

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function rawWeight(set: RecordSetValues): number {
  return finite(set.weight);
}

function rawReps(set: RecordSetValues): number {
  return finite(set.reps);
}

function rawDuration(set: RecordSetValues): number {
  return finite(set.durationS);
}

function rawDistance(set: RecordSetValues): number {
  return finite(set.distanceM);
}

function trackingValues(set: RecordSetValues): TrackingValues {
  return {
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
  };
}

function bodyWeightKnown(context: RecordContext): boolean {
  const value = context.bodyWeightKg;
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isRecordable(set: RecordSetValues): boolean {
  if (isWarmupSet(set)) {
    return false;
  }

  return set.completionStatus == null || set.completionStatus === 'performed';
}

function modeOf(exercise: RecordExercise, set: RecordSetValues): ExerciseTrackingType | null {
  const parsed = parseExerciseTrackingType(exercise.trackingType);
  if (!parsed) {
    return null;
  }

  return resolvedTrackingType(parsed, trackingValues(set));
}

function calculatorExercise(exercise: RecordExercise): ExerciseVolumeData {
  return {
    equipmentType: exercise.equipmentType ?? undefined,
    trackingType: parseExerciseTrackingType(exercise.trackingType),
  };
}

function weightScore(
  exercise: RecordExercise,
  values: TrackingValues,
  context: RecordContext,
  kind: 'weight' | 'least_help'
): number {
  if (kind === 'least_help' && !bodyWeightKnown(context)) {
    return -rawWeight(values);
  }

  return recordWeightKg(exercise, values, context);
}

function metricsForSet(
  exercise: RecordExercise,
  set: RecordSetValues,
  context: RecordContext
): SetMetrics {
  const type = modeOf(exercise, set);
  const values = trackingValues(set);
  if (type === null) {
    if (rawReps(set) === 0) {
      return { type: null, metrics: [] };
    }

    const volume = calculateTrackedSetVolume(
      set,
      calculatorExercise(exercise),
      context.bodyWeightKg ?? 0
    );

    return {
      type: null,
      metrics: [
        { kind: 'weight', score: rawWeight(set), typed: rawWeight(set) },
        { kind: 'reps', score: rawReps(set), typed: rawReps(set) },
        { kind: 'volume', score: volume, typed: volume },
      ],
    };
  }

  const fields = trackingFields(type);
  const metrics: Metric[] = [];
  if (fields.includes('weight')) {
    const kind: 'weight' | 'least_help' = type === 'bodyweight_assisted' ? 'least_help' : 'weight';
    metrics.push({
      kind,
      score: weightScore(exercise, values, context, kind),
      typed: rawWeight(set),
    });
  }

  if (fields.includes('reps')) {
    metrics.push({ kind: 'reps', score: rawReps(set), typed: rawReps(set) });
    metrics.push({
      kind: 'one_rep_max',
      score: estimated1RMKg(exercise, values, context),
      typed: rawWeight(set),
    });
    metrics.push({
      kind: 'volume',
      score: liveVolumeKg(exercise, values, context),
      typed: rawWeight(set),
    });
  }

  if (fields.includes('duration')) {
    metrics.push({ kind: 'duration', score: rawDuration(set), typed: rawDuration(set) });
  }

  if (fields.includes('distance')) {
    metrics.push({ kind: 'distance', score: rawDistance(set), typed: rawDistance(set) });
  }

  return { type, metrics };
}

function kindComparable(
  kind: RecordKind,
  currentType: ExerciseTrackingType | null,
  historyType: ExerciseTrackingType | null
): boolean {
  if (currentType === historyType) {
    return true;
  }

  if (kind === 'reps') {
    return true;
  }

  if (kind === 'weight') {
    return currentType !== 'bodyweight_assisted' && historyType !== 'bodyweight_assisted';
  }

  return false;
}

function priorityOf(kind: RecordKind): number {
  return RECORD_KIND_PRIORITY.indexOf(kind);
}

function pickSetValues(set: RecordSetValues): RecordSetValues {
  return {
    weight: rawWeight(set),
    reps: rawReps(set),
    durationS: set.durationS ?? null,
    distanceM: set.distanceM ?? null,
    repsInReserve: set.repsInReserve ?? null,
  };
}

export function evaluateSetRecord({
  exercise,
  set,
  history,
  context = {},
}: {
  exercise: RecordExercise;
  set: RecordSetInput;
  history: readonly RecordSetInput[];
  context?: RecordContext;
}): SetRecord | null {
  if (!isRecordable(set)) {
    return null;
  }

  const current = metricsForSet(exercise, set, context);
  if (current.metrics.length === 0) {
    return null;
  }

  const beaten: {
    metric: Metric;
    previousMetric: Metric;
    previousSet: RecordSetInput;
  }[] = [];

  for (const metric of current.metrics) {
    let best: { metric: Metric; set: RecordSetInput } | null = null;
    for (const previousSet of history) {
      if (!isRecordable(previousSet)) {
        continue;
      }

      const previous = metricsForSet(exercise, previousSet, context);
      if (!kindComparable(metric.kind, current.type, previous.type)) {
        continue;
      }

      const previousMetric = previous.metrics.find((candidate) => candidate.kind === metric.kind);
      if (!previousMetric) {
        continue;
      }

      if (!best || previousMetric.score > best.metric.score) {
        best = { metric: previousMetric, set: previousSet };
      }
    }

    if (best && metric.score > best.metric.score) {
      beaten.push({
        metric,
        previousMetric: best.metric,
        previousSet: best.set,
      });
    }
  }

  if (beaten.length === 0) {
    return null;
  }

  beaten.sort((a, b) => priorityOf(a.metric.kind) - priorityOf(b.metric.kind));
  const primary = beaten[0];

  return {
    setId: set.id,
    kind: primary.metric.kind,
    kinds: beaten.map((entry) => entry.metric.kind),
    typedValue: primary.metric.typed,
    previousValue: primary.previousMetric.typed,
    newSet: pickSetValues(set),
    previousSet: pickSetValues(primary.previousSet),
    previousDate: primary.previousSet.workoutStartedAt ?? primary.previousSet.createdAt ?? null,
    trackingType: current.type,
  };
}

function compareSetOrder(a: RecordSetInput, b: RecordSetInput): number {
  return finite(a.setOrder) - finite(b.setOrder) || finite(a.createdAt) - finite(b.createdAt);
}

export function deriveExerciseRecordSets({
  exercise,
  historySets,
  currentSets,
  context = {},
}: {
  exercise: RecordExercise;
  historySets: readonly RecordSetInput[];
  currentSets: readonly RecordSetInput[];
  context?: RecordContext;
}): Map<string, SetRecord> {
  const accumulated = historySets.filter(isRecordable);
  const ordered = currentSets
    .map((set, index) => ({ set, index }))
    .filter(({ set }) => isRecordable(set))
    .sort((a, b) => compareSetOrder(a.set, b.set) || a.index - b.index)
    .map(({ set }) => set);
  const records = new Map<string, SetRecord>();

  for (const set of ordered) {
    const record = evaluateSetRecord({ exercise, set, history: accumulated, context });
    if (record) {
      records.set(set.id, record);
    }

    accumulated.push(set);
  }

  return records;
}

function maxBy<T>(items: readonly T[], value: (item: T) => number): T {
  return items.reduce((best, current) => (value(current) > value(best) ? current : best));
}

function legacyRecordable(set: RecordSetValues): boolean {
  return isRecordable(set) && rawReps(set) !== 0;
}

export function detectLegacyExerciseRecords({
  exercise,
  exerciseId,
  exerciseName,
  currentSets,
  historicalSets,
  context = {},
}: {
  exercise: RecordExercise;
  exerciseId: string;
  exerciseName: string;
  currentSets: readonly RecordSetInput[];
  historicalSets: readonly RecordSetInput[];
  context?: RecordContext;
}): PersonalRecord[] {
  const current = currentSets.filter(legacyRecordable);
  if (current.length === 0) {
    return [];
  }

  const historical = historicalSets.filter(legacyRecordable);
  const bodyWeightKg = context.bodyWeightKg ?? 0;
  const volFor = (set: RecordSetValues) =>
    calculateTrackedSetVolume(set, calculatorExercise(exercise), bodyWeightKg);
  const weightFor = (set: RecordSetValues) => recordWeightKg(exercise, set, { bodyWeightKg });

  const bestSet = maxBy(current, volFor);
  const maxWeightSet = maxBy(current, weightFor);
  const maxRepsSet = maxBy(current, (set) => rawReps(set));
  const base = { exerciseId, exerciseName };

  if (historical.length === 0) {
    return [
      {
        ...base,
        type: 'volume',
        previousBest: { weight: 0, reps: 0, volume: 0, date: 0 },
        newRecord: {
          weight: weightFor(bestSet),
          reps: rawReps(bestSet),
          volume: volFor(bestSet),
        },
      },
    ];
  }

  const bestHistorical = maxBy(historical, volFor);
  const bestHistoricalWeightSet = maxBy(historical, weightFor);
  const bestHistoricalRepsSet = maxBy(historical, (set) => rawReps(set));
  const bestHistoricalVolume = volFor(bestHistorical);
  const bestHistoricalWeight = weightFor(bestHistoricalWeightSet);
  const bestHistoricalReps = rawReps(bestHistoricalRepsSet);
  const currentVolume = volFor(bestSet);
  const records: PersonalRecord[] = [];

  if (currentVolume > bestHistoricalVolume) {
    records.push({
      ...base,
      type: 'volume',
      previousBest: {
        weight: weightFor(bestHistorical),
        reps: rawReps(bestHistorical),
        volume: bestHistoricalVolume,
        date: bestHistorical.workoutStartedAt ?? 0,
      },
      newRecord: {
        weight: weightFor(bestSet),
        reps: rawReps(bestSet),
        volume: currentVolume,
      },
    });
  }

  if (weightFor(maxWeightSet) > bestHistoricalWeight) {
    records.push({
      ...base,
      type: 'weight',
      previousBest: {
        weight: bestHistoricalWeight,
        reps: 0,
        volume: 0,
        date: bestHistoricalWeightSet.workoutStartedAt ?? bestHistorical.workoutStartedAt ?? 0,
      },
      newRecord: {
        weight: weightFor(maxWeightSet),
        reps: rawReps(maxWeightSet),
        volume: volFor(maxWeightSet),
      },
    });
  }

  if (rawReps(maxRepsSet) > bestHistoricalReps) {
    records.push({
      ...base,
      type: 'reps',
      previousBest: {
        weight: 0,
        reps: bestHistoricalReps,
        volume: 0,
        date: bestHistoricalRepsSet.workoutStartedAt ?? bestHistorical.workoutStartedAt ?? 0,
      },
      newRecord: {
        weight: weightFor(maxRepsSet),
        reps: rawReps(maxRepsSet),
        volume: volFor(maxRepsSet),
      },
    });
  }

  return records;
}

function recordVolume(
  set: RecordSetValues,
  exercise: RecordExercise,
  trackingType: ExerciseTrackingType | null,
  context: RecordContext
): number {
  if (trackingType === null) {
    return calculateTrackedSetVolume(set, calculatorExercise(exercise), context.bodyWeightKg ?? 0);
  }

  return liveVolumeKg(exercise, trackingValues(set), context);
}

export function toPersonalRecord({
  record,
  exercise,
  exerciseId,
  exerciseName,
  context = {},
}: {
  record: SetRecord;
  exercise: RecordExercise;
  exerciseId: string;
  exerciseName: string;
  context?: RecordContext;
}): PersonalRecord {
  const newSet = record.newSet;
  const previousSet = record.previousSet;
  const newVolume = recordVolume(newSet, exercise, record.trackingType, context);
  const previousVolume = recordVolume(previousSet, exercise, record.trackingType, context);

  return {
    exerciseId,
    exerciseName,
    setId: record.setId,
    type: record.kind,
    trackingType: record.trackingType,
    previousBest: {
      weight: rawWeight(previousSet),
      reps: rawReps(previousSet),
      volume: previousVolume,
      date: record.previousDate ?? 0,
      ...(previousSet.durationS != null ? { durationS: rawDuration(previousSet) } : {}),
      ...(previousSet.distanceM != null ? { distanceM: rawDistance(previousSet) } : {}),
    },
    newRecord: {
      weight: rawWeight(newSet),
      reps: rawReps(newSet),
      volume: newVolume,
      ...(newSet.durationS != null ? { durationS: rawDuration(newSet) } : {}),
      ...(newSet.distanceM != null ? { distanceM: rawDistance(newSet) } : {}),
    },
  };
}

export function detectExerciseRecords({
  exercise,
  exerciseId,
  exerciseName,
  currentSets,
  historicalSets,
  context = {},
}: {
  exercise: RecordExercise;
  exerciseId: string;
  exerciseName: string;
  currentSets: readonly RecordSetInput[];
  historicalSets: readonly RecordSetInput[];
  context?: RecordContext;
}): PersonalRecord[] {
  if (!parseExerciseTrackingType(exercise.trackingType)) {
    return detectLegacyExerciseRecords({
      exercise,
      exerciseId,
      exerciseName,
      currentSets,
      historicalSets,
      context,
    });
  }

  const records = deriveExerciseRecordSets({
    exercise,
    historySets: historicalSets,
    currentSets,
    context,
  });

  return currentSets
    .map((set, index) => ({ set, index }))
    .filter(({ set }) => records.has(set.id))
    .sort((a, b) => compareSetOrder(a.set, b.set) || a.index - b.index)
    .map(({ set }) =>
      toPersonalRecord({
        record: records.get(set.id)!,
        exercise,
        exerciseId,
        exerciseName,
        context,
      })
    );
}
