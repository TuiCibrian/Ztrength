export type RoutineSetType = 'normal' | 'warmup' | 'drop_set';

export type RoutineSetField = 'reps' | 'weight';

export type RoutineSetRow = {
  reps: number;
  weightKg: number;
  setType: string;
  repsText?: string;
  weightText?: string;
};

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

export function addSet(rows: readonly RoutineSetRow[]): RoutineSetRow[] {
  const last = rows[rows.length - 1];

  return [
    ...rows,
    last
      ? { reps: last.reps, weightKg: last.weightKg, setType: last.setType }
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

export function isInvalidField(
  row: RoutineSetRow,
  field: RoutineSetField,
  isBodyweight: boolean
): boolean {
  if (field === 'reps') {
    return row.repsText !== undefined && parseRepsText(row.repsText) === null;
  }

  if (row.weightText === undefined || (isBodyweight && row.weightText.trim() === '')) {
    return false;
  }

  return parseWeightText(row.weightText) === null;
}

export function hasInvalidRow(rows: readonly RoutineSetRow[], isBodyweight: boolean): boolean {
  return rows.some(
    (row) =>
      isInvalidField(row, 'reps', isBodyweight) || isInvalidField(row, 'weight', isBodyweight)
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
    delete settled[field === 'reps' ? 'repsText' : 'weightText'];

    return settled;
  });
}

export function setNumbers(rows: readonly RoutineSetRow[]): (number | null)[] {
  let working = 0;

  return rows.map((row) => (row.setType === 'warmup' ? null : ++working));
}
