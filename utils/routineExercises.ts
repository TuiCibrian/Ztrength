import { randomUUID } from 'expo-crypto';

import { type RoutineSetRow, rowsFromUniform, summarizeRows } from '@/utils/routineSets';
import type { ExerciseMetadata } from '@/utils/workout';

export type RoutineExercise = ExerciseMetadata & {
  key: string;
  id: string;
  name: string;
  setRows: RoutineSetRow[];
};

export type RoutineExerciseInput = Omit<RoutineExercise, 'key'>;

export function appendExercises(
  current: readonly RoutineExercise[],
  additions: readonly RoutineExerciseInput[]
): RoutineExercise[] {
  return additions.reduce<RoutineExercise[]>(
    (list, addition) => {
      const occurrences = list.filter((exercise) => exercise.id === addition.id).length;
      const key = occurrences === 0 ? addition.id : `${addition.id}#${occurrences + 1}`;

      return [...list, { ...addition, key }];
    },
    [...current]
  );
}

export function addNewExercises(
  current: readonly RoutineExercise[],
  additions: readonly RoutineExerciseInput[]
): RoutineExercise[] {
  const present = new Set(current.map((exercise) => exercise.id));

  return appendExercises(
    current,
    additions.filter((addition) => !present.has(addition.id))
  );
}

export function withRows(exercise: RoutineExercise, setRows: RoutineSetRow[]): RoutineExercise {
  const { sets, reps, weight, setType } = summarizeRows(setRows);

  return { ...exercise, setRows, sets, reps, weight, setType };
}

export function ensureRows(metadata: ExerciseMetadata): RoutineSetRow[] {
  return metadata.setRows?.length ? metadata.setRows : rowsFromUniform(metadata);
}

export function normalizeSupersets(list: readonly RoutineExercise[]): RoutineExercise[] {
  const used = new Set<string>();
  const result = [...list];
  let start = 0;

  while (start < result.length) {
    const groupId = result[start].groupId;
    let end = start + 1;

    while (groupId && end < result.length && result[end].groupId === groupId) {
      end++;
    }

    if (groupId) {
      let nextGroupId: string | undefined;

      if (end - start > 1) {
        nextGroupId = used.has(groupId) ? randomUUID() : groupId;
        used.add(nextGroupId);
      }

      for (let index = start; index < end; index++) {
        result[index] = { ...result[index], groupId: nextGroupId };
      }
    }

    start = end;
  }

  return result;
}

export function toggleSuperset(list: readonly RoutineExercise[], key: string): RoutineExercise[] {
  const index = list.findIndex((exercise) => exercise.key === key);
  const exercise = list[index];

  if (!exercise) {
    return [...list];
  }

  if (exercise.groupId) {
    return normalizeSupersets(
      list.map((item) => (item.key === key ? { ...item, groupId: undefined } : item))
    );
  }

  const next = list[index + 1];

  if (!next) {
    return [...list];
  }

  const groupId = next.groupId ?? randomUUID();

  return list.map((item, position) =>
    position === index || position === index + 1 ? { ...item, groupId } : item
  );
}

export function arrangeExercises(
  list: readonly RoutineExercise[],
  { orderedIds, removedIds }: { orderedIds: string[]; removedIds: string[] }
): RoutineExercise[] {
  const removed = new Set(removedIds);
  const byKey = new Map(list.map((exercise) => [exercise.key, exercise]));
  const ordered = orderedIds.flatMap((key) => byKey.get(key) ?? []);
  const listed = new Set(orderedIds);
  const rest = list.filter((exercise) => !listed.has(exercise.key));

  return normalizeSupersets([...ordered, ...rest].filter((exercise) => !removed.has(exercise.key)));
}
