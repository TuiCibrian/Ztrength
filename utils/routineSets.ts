import {
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  trackingFields,
} from '@/utils/exerciseTracking';
import { parseTrackingDurationClock } from '@/utils/trackingFormat';

import { isDropSet, isFailureSet, isNumberedWorkoutSet } from './workoutSetCompletion';

export type RoutineSetType = 'normal' | 'warmup' | 'drop_set' | 'failure';

export type RoutineSetField = 'reps' | 'weight' | 'duration' | 'distance';

export type RoutineSetRow = {
  reps: number;
  weightKg: number;
  setType: string;
  durationS?: number;
  distanceM?: number;
  repsText?: string;
  weightText?: string;
  durationText?: string;
  distanceText?: string;
};

export type RoutineTemplateSetRow = {
  reps: number;
  weightKg: number;
  setType: string;
  durationS?: number;
  distanceM?: number;
};

export function toTemplateSetRows(
  rows: readonly RoutineSetRow[],
  trackingType: ExerciseTrackingType | string | null | undefined
): RoutineTemplateSetRow[] {
  const parsedType = parseExerciseTrackingType(trackingType);
  const fields = trackingFields(parsedType);

  return rows.map(({ reps, weightKg, setType, durationS, distanceM }) => {
    const typedValues = {
      setType,
      ...(durationS !== undefined ? { durationS } : {}),
      ...(distanceM !== undefined ? { distanceM } : {}),
    };
    const hasTyped =
      (fields.includes('duration') && durationS !== undefined) ||
      (fields.includes('distance') && distanceM !== undefined);
    if (!parsedType || !hasTyped) {
      return { reps, weightKg, ...typedValues };
    }

    return {
      reps: fields.includes('reps') ? reps : 0,
      weightKg: fields.includes('weight') ? weightKg : 0,
      ...typedValues,
    };
  });
}

export type UniformSets = {
  sets: number;
  reps: number;
  weight: number;
  setType?: string;
};

export function rowsFromUniform({ sets, reps, weight, setType }: UniformSets): RoutineSetRow[] {
  return Array.from({ length: Math.max(1, sets) }, () => ({
    reps,
    weightKg: weight,
    setType: setType ?? 'normal',
  }));
}

export function summarizeRows(rows: readonly RoutineSetRow[]): Required<UniformSets> {
  const main = rows.find((row) => row.setType === 'normal') ?? rows[0];

  return {
    sets: rows.length,
    reps: main?.reps ?? 0,
    weight: main?.weightKg ?? 0,
    setType: rows[0]?.setType ?? 'normal',
  };
}

export function addSet(
  rows: readonly RoutineSetRow[],
  trackingType?: ExerciseTrackingType | string | null
): RoutineSetRow[] {
  const last = rows[rows.length - 1];
  const parsedType = parseExerciseTrackingType(trackingType);
  const fields = parsedType ? trackingFields(parsedType) : null;

  return [
    ...rows,
    last
      ? {
          reps: fields && !fields.includes('reps') ? 0 : last.reps,
          weightKg: fields && !fields.includes('weight') ? 0 : last.weightKg,
          ...(last.durationS !== undefined && (!fields || fields.includes('duration'))
            ? { durationS: last.durationS }
            : {}),
          ...(last.distanceM !== undefined && (!fields || fields.includes('distance'))
            ? { distanceM: last.distanceM }
            : {}),
          setType: isDropSet(last) || isFailureSet(last) ? 'normal' : last.setType,
        }
      : { reps: 0, weightKg: 0, setType: 'normal' },
  ];
}

export function removeSet(rows: readonly RoutineSetRow[], index: number): RoutineSetRow[] {
  return rows.length <= 1 ? [...rows] : rows.filter((_, position) => position !== index);
}

export function setSetType(
  rows: readonly RoutineSetRow[],
  index: number,
  setType: RoutineSetType
): RoutineSetRow[] {
  return rows.map((row, position) => (position === index ? { ...row, setType } : row));
}

export function setSetValues(
  rows: readonly RoutineSetRow[],
  index: number,
  values: Partial<RoutineSetRow>
): RoutineSetRow[] {
  return rows.map((row, position) => (position === index ? { ...row, ...values } : row));
}

export function parseWeightText(text: string): number | null {
  const normalized = text.trim().replace(',', '.').replace(/\.$/, '');

  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

export function parseRepsText(text: string): number | null {
  const trimmed = text.trim();

  return /^\d+$/.test(trimmed) && Number(trimmed) > 0 ? Number(trimmed) : null;
}

export function parseRoutineDurationText(text: string): number | null {
  const parsed = parseTrackingDurationClock(text);
  return parsed !== null && parsed > 0 ? parsed : null;
}

export function parseRoutineDistanceText(text: string): number | null {
  const parsed = parseWeightText(text);
  return parsed !== null && parsed > 0 ? parsed : null;
}

export function isInvalidField(
  row: RoutineSetRow,
  field: RoutineSetField,
  isBodyweight: boolean
): boolean {
  if (field === 'reps') {
    return row.repsText !== undefined && parseRepsText(row.repsText) === null;
  }

  if (field === 'weight') {
    if (row.weightText === undefined || (isBodyweight && row.weightText.trim() === '')) {
      return false;
    }

    return parseWeightText(row.weightText) === null;
  }

  if (field === 'duration') {
    return row.durationText !== undefined && parseRoutineDurationText(row.durationText) === null;
  }

  return row.distanceText !== undefined && parseRoutineDistanceText(row.distanceText) === null;
}

export function hasInvalidRow(rows: readonly RoutineSetRow[], isBodyweight: boolean): boolean {
  return rows.some(
    (row) =>
      isInvalidField(row, 'reps', isBodyweight) ||
      isInvalidField(row, 'weight', isBodyweight) ||
      isInvalidField(row, 'duration', isBodyweight) ||
      isInvalidField(row, 'distance', isBodyweight)
  );
}

export function typeReps(
  rows: readonly RoutineSetRow[],
  index: number,
  text: string
): RoutineSetRow[] {
  const reps = parseRepsText(text);

  return setSetValues(rows, index, { repsText: text, ...(reps === null ? {} : { reps }) });
}

export function typeWeight(
  rows: readonly RoutineSetRow[],
  index: number,
  text: string,
  toKg: (value: number) => number,
  isBodyweight: boolean
): RoutineSetRow[] {
  const typed = isBodyweight && text.trim() === '' ? 0 : parseWeightText(text);

  return setSetValues(rows, index, {
    weightText: text,
    ...(typed === null ? {} : { weightKg: toKg(typed) }),
  });
}

export function typeDuration(
  rows: readonly RoutineSetRow[],
  index: number,
  text: string
): RoutineSetRow[] {
  const duration = parseRoutineDurationText(text);

  return setSetValues(rows, index, {
    durationText: text,
    ...(duration === null ? {} : { durationS: duration }),
  });
}

export function typeDistance(
  rows: readonly RoutineSetRow[],
  index: number,
  text: string,
  toMeters: (value: number) => number
): RoutineSetRow[] {
  const typed = parseRoutineDistanceText(text);

  return setSetValues(rows, index, {
    distanceText: text,
    ...(typed === null ? {} : { distanceM: toMeters(typed) }),
  });
}

export function settleField(
  rows: readonly RoutineSetRow[],
  index: number,
  field: RoutineSetField,
  isBodyweight: boolean
): RoutineSetRow[] {
  return rows.map((row, position) => {
    if (position !== index || isInvalidField(row, field, isBodyweight)) {
      return row;
    }

    const settled = { ...row };
    if (field === 'reps') {
      delete settled.repsText;
    } else if (field === 'weight') {
      delete settled.weightText;
    } else if (field === 'duration') {
      delete settled.durationText;
    } else {
      delete settled.distanceText;
    }

    return settled;
  });
}

export function setNumbers(rows: readonly RoutineSetRow[]): (number | null)[] {
  let working = 0;

  return rows.map((row) => (isNumberedWorkoutSet(row) ? ++working : null));
}
