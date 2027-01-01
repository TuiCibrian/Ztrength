import { parseSetPrescription } from '@/utils/setPrescription';

export type RoutineDiffTemplateExercise = {
  id: string;
  exerciseId: string;
  notes?: string;
  exerciseOrder: number;
  groupId?: string;
  progressionJson?: string;
};

export type RoutineDiffTemplateSet = {
  id: string;
  templateExerciseId: string;
  targetReps: number;
  targetWeight: number;
  targetDurationS?: number;
  targetDistanceM?: number;
  restTimeAfter?: number;
  setOrder: number;
  setType?: string;
};

export type RoutineDiffLogExercise = {
  id: string;
  exerciseId: string;
  templateExerciseId?: string;
  notes?: string;
  exerciseOrder: number;
  groupId?: string;
  replacedExerciseId?: string;
  substitutionReason?: string;
  deletedAt?: number | null;
};

export type RoutineDiffLogSet = {
  id: string;
  logExerciseId: string;
  reps: number;
  weight: number;
  durationS?: number;
  distanceM?: number;
  restTimeAfter?: number;
  setOrder: number;
  setType?: string;
  completionStatus?: string | null;
  prescriptionJson?: string;
  deletedAt?: number | null;
};

export type RoutineDiffInput = {
  templateExercises: readonly RoutineDiffTemplateExercise[];
  templateSets: readonly RoutineDiffTemplateSet[];
  logExercises: readonly RoutineDiffLogExercise[];
  logSets: readonly RoutineDiffLogSet[];
  sessionVariant?: string | null;
};

export type NewRoutineSet = {
  logSetId: string;
  targetReps: number;
  targetWeight: number;
  targetDurationS?: number;
  targetDistanceM?: number;
  restTimeAfter?: number;
  setType: string;
};

export type RoutineSetPlan =
  | { kind: 'keep'; templateSetId: string; setOrder: number; setType?: string }
  | ({ kind: 'add'; setOrder: number } & NewRoutineSet);

export type RoutineExercisePlan =
  | {
      kind: 'keep';
      templateExerciseId: string;
      exerciseId: string;
      exerciseOrder: number;
      sets: RoutineSetPlan[];
    }
  | {
      kind: 'add';
      logExerciseId: string;
      exerciseId: string;
      exerciseOrder: number;
      notes?: string;
      groupId?: string;
      sets: RoutineSetPlan[];
    };

export type RoutineUpdatePlan = {
  exercises: RoutineExercisePlan[];
  removedExerciseIds: string[];
  removedSetIds: string[];
};

export type RoutineDiffChange =
  | { kind: 'exerciseAdded'; exerciseId: string; logExerciseId: string }
  | { kind: 'exerciseRemoved'; exerciseId: string; templateExerciseId: string }
  | {
      kind: 'setsAdded';
      exerciseId: string;
      templateExerciseId?: string;
      logExerciseId?: string;
      count: number;
    }
  | {
      kind: 'setsRemoved';
      exerciseId: string;
      templateExerciseId: string;
      logExerciseId?: string;
      count: number;
    }
  | {
      kind: 'setTypeChanged';
      exerciseId: string;
      templateExerciseId: string;
      logExerciseId: string;
      templateSetId: string;
      logSetId: string;
      setNumber: number;
      from: string;
      to: string;
    }
  | { kind: 'orderChanged' };

export type RoutineDiffResult = {
  hasChanges: boolean;
  changes: RoutineDiffChange[];
  plan: RoutineUpdatePlan;
};

const WARMUP_TYPE = 'warmup';

function setTypeOf(set: { setType?: string }): string {
  return set.setType || 'normal';
}

function isNeutralSet(set: Pick<RoutineDiffLogSet, 'completionStatus'>): boolean {
  return set.completionStatus === 'skipped' || set.completionStatus === 'planned';
}

function byOrder<T extends { setOrder: number }>(sets: readonly T[]): T[] {
  return [...sets].sort((a, b) => a.setOrder - b.setOrder);
}

type PlannedSet =
  | { kind: 'keep'; templateSetId: string; setType?: string }
  | { kind: 'add'; values: NewRoutineSet };

type AlignOp =
  | { kind: 'match'; routine: number; log: number }
  | { kind: 'delete'; routine: number }
  | { kind: 'insert'; log: number };

function alignSets(
  routineTypes: readonly string[],
  logSets: readonly RoutineDiffLogSet[]
): AlignOp[] {
  const m = routineTypes.length;
  const n = logSets.length;
  const matchCost = (i: number, j: number) =>
    isNeutralSet(logSets[j]) || routineTypes[i] === setTypeOf(logSets[j]) ? 0 : 1;
  const insertCost = (j: number) => (isNeutralSet(logSets[j]) ? 0 : 1);
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    dp[i][n] = dp[i + 1][n] + 1;
  }

  for (let j = n - 1; j >= 0; j--) {
    dp[m][j] = dp[m][j + 1] + insertCost(j);
  }

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = Math.min(matchCost(i, j) + dp[i + 1][j + 1], 1 + dp[i + 1][j]);
    }
  }

  const ops: AlignOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (matchCost(i, j) + dp[i + 1][j + 1] === dp[i][j]) {
      ops.push({ kind: 'match', routine: i, log: j });
      i++;
      j++;
    } else {
      ops.push({ kind: 'delete', routine: i });
      i++;
    }
  }

  while (i < m) {
    ops.push({ kind: 'delete', routine: i });
    i++;
  }

  while (j < n) {
    ops.push({ kind: 'insert', log: j });
    j++;
  }

  return ops;
}

function logSetToNewRoutineSet(set: RoutineDiffLogSet): NewRoutineSet {
  return {
    logSetId: set.id,
    targetReps: set.reps,
    targetWeight: set.weight,
    ...(set.durationS !== undefined ? { targetDurationS: set.durationS } : {}),
    ...(set.distanceM !== undefined ? { targetDistanceM: set.distanceM } : {}),
    ...(set.restTimeAfter !== undefined ? { restTimeAfter: set.restTimeAfter } : {}),
    setType: setTypeOf(set),
  };
}

function droppedSetCount(sets: readonly RoutineDiffLogSet[]): number {
  const ids = new Set<string>();
  for (const set of sets) {
    for (const id of parseSetPrescription(set.prescriptionJson)?.droppedSetIds ?? []) {
      ids.add(id);
    }
  }

  return ids.size;
}

function leadingWarmupCount(sets: readonly { setType?: string }[]): number {
  let count = 0;
  while (count < sets.length && setTypeOf(sets[count]) === WARMUP_TYPE) {
    count++;
  }

  return count;
}

function isButtonWarmup(set: RoutineDiffLogSet): boolean {
  return (
    setTypeOf(set) === WARMUP_TYPE &&
    parseSetPrescription(set.prescriptionJson)?.warmupButton === true
  );
}

function withoutButtonWarmups(logSets: readonly RoutineDiffLogSet[]): RoutineDiffLogSet[] {
  return logSets.filter((set) => !isButtonWarmup(set));
}

type MatchedGroup = {
  templateExerciseId: string;
  logExerciseIds: string[];
  sets: RoutineDiffLogSet[];
};

function planMatchedExercise({
  templateExercise,
  templateSets,
  group,
  isShort,
  changes,
}: {
  templateExercise: RoutineDiffTemplateExercise;
  templateSets: readonly RoutineDiffTemplateSet[];
  group: MatchedGroup;
  isShort: boolean;
  changes: RoutineDiffChange[];
}): { plan: RoutineExercisePlan; removedSetIds: string[] } {
  const routineSets = byOrder(templateSets);
  const logSets = byOrder(group.sets);
  const logCompare = withoutButtonWarmups(logSets);
  const dropped = Math.min(
    droppedSetCount(logSets),
    routineSets.filter((set) => setTypeOf(set) !== WARMUP_TYPE).length
  );
  const reservedIds = new Set<string>();
  if (dropped > 0) {
    let remaining = dropped;
    for (let index = routineSets.length - 1; index >= 0 && remaining > 0; index--) {
      if (setTypeOf(routineSets[index]) === WARMUP_TYPE) {
        continue;
      }

      reservedIds.add(routineSets[index].id);
      remaining--;
    }
  }

  const activeRoutineSets = routineSets
    .map((set, originalIndex) => ({ set, originalIndex }))
    .filter(({ set }) => !reservedIds.has(set.id));
  const ops = alignSets(
    activeRoutineSets.map(({ set }) => setTypeOf(set)),
    logCompare
  );
  const plannedSets: PlannedSet[] = [];
  const removedSetIds: string[] = [];
  let addedCount = 0;
  let removedCount = 0;
  const typeChanges: {
    templateSetId: string;
    logSetId: string;
    setNumber: number;
    from: string;
    to: string;
  }[] = [];
  const firstLogExerciseId = group.logExerciseIds[0];

  for (const op of ops) {
    if (op.kind === 'match') {
      const routineSet = activeRoutineSets[op.routine];
      const logSet = logCompare[op.log];
      const from = setTypeOf(routineSet.set);
      const to = setTypeOf(logSet);
      if (!isNeutralSet(logSet) && from !== to) {
        typeChanges.push({
          templateSetId: routineSet.set.id,
          logSetId: logSet.id,
          setNumber: routineSet.originalIndex + 1,
          from,
          to,
        });
        plannedSets.push({ kind: 'keep', templateSetId: routineSet.set.id, setType: to });
      } else {
        plannedSets.push({ kind: 'keep', templateSetId: routineSet.set.id });
      }

      continue;
    }

    if (op.kind === 'delete') {
      const routineSet = activeRoutineSets[op.routine];
      if (isShort) {
        plannedSets.push({ kind: 'keep', templateSetId: routineSet.set.id });
      } else {
        removedSetIds.push(routineSet.set.id);
        removedCount++;
      }

      continue;
    }

    const logSet = logCompare[op.log];
    if (isNeutralSet(logSet)) {
      continue;
    }

    plannedSets.push({ kind: 'add', values: logSetToNewRoutineSet(logSet) });
    addedCount++;
  }

  for (const set of routineSets) {
    if (reservedIds.has(set.id)) {
      plannedSets.push({ kind: 'keep', templateSetId: set.id });
    }
  }

  if (addedCount > 0) {
    changes.push({
      kind: 'setsAdded',
      exerciseId: templateExercise.exerciseId,
      templateExerciseId: templateExercise.id,
      logExerciseId: firstLogExerciseId,
      count: addedCount,
    });
  }

  if (removedCount > 0) {
    changes.push({
      kind: 'setsRemoved',
      exerciseId: templateExercise.exerciseId,
      templateExerciseId: templateExercise.id,
      logExerciseId: firstLogExerciseId,
      count: removedCount,
    });
  }

  for (const change of typeChanges) {
    changes.push({
      kind: 'setTypeChanged',
      exerciseId: templateExercise.exerciseId,
      templateExerciseId: templateExercise.id,
      logExerciseId: firstLogExerciseId,
      templateSetId: change.templateSetId,
      logSetId: change.logSetId,
      setNumber: change.setNumber,
      from: change.from,
      to: change.to,
    });
  }

  return {
    plan: {
      kind: 'keep',
      templateExerciseId: templateExercise.id,
      exerciseId: templateExercise.exerciseId,
      exerciseOrder: templateExercise.exerciseOrder,
      sets: plannedSets.map((set) =>
        set.kind === 'keep'
          ? {
              kind: 'keep',
              templateSetId: set.templateSetId,
              setOrder: 0,
              ...(set.setType !== undefined ? { setType: set.setType } : {}),
            }
          : { kind: 'add', setOrder: 0, ...set.values }
      ),
    },
    removedSetIds,
  };
}

export function diffRoutine(input: RoutineDiffInput): RoutineDiffResult {
  const isShort = Boolean(input.sessionVariant);
  const templateExercises = [...input.templateExercises].sort(
    (a, b) => a.exerciseOrder - b.exerciseOrder
  );
  const templateById = new Map(templateExercises.map((exercise) => [exercise.id, exercise]));
  const templateSets = byOrder(input.templateSets);
  const templateSetsByExercise = new Map<string, RoutineDiffTemplateSet[]>();
  for (const set of templateSets) {
    const list = templateSetsByExercise.get(set.templateExerciseId) ?? [];
    list.push(set);
    templateSetsByExercise.set(set.templateExerciseId, list);
  }

  const logExercises = [...input.logExercises]
    .filter((exercise) => !exercise.deletedAt)
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder);
  const liveLogSets = input.logSets.filter((set) => !set.deletedAt);
  const setsByLogExercise = new Map<string, RoutineDiffLogSet[]>();
  for (const set of liveLogSets) {
    const list = setsByLogExercise.get(set.logExerciseId) ?? [];
    list.push(set);
    setsByLogExercise.set(set.logExerciseId, list);
  }

  const groups = new Map<string, MatchedGroup>();
  const sequence: (
    | { kind: 'matched'; templateExerciseId: string }
    | { kind: 'new'; logExercise: RoutineDiffLogExercise }
  )[] = [];
  for (const logExercise of logExercises) {
    const matchedId = logExercise.templateExerciseId;
    if (matchedId && templateById.has(matchedId)) {
      let group = groups.get(matchedId);
      if (!group) {
        group = { templateExerciseId: matchedId, logExerciseIds: [], sets: [] };
        groups.set(matchedId, group);
        sequence.push({ kind: 'matched', templateExerciseId: matchedId });
      }

      group.logExerciseIds.push(logExercise.id);
      group.sets.push(...(setsByLogExercise.get(logExercise.id) ?? []));
    } else {
      sequence.push({ kind: 'new', logExercise });
    }
  }

  const changes: RoutineDiffChange[] = [];
  const plansByKey = new Map<string, RoutineExercisePlan>();
  const removedExerciseIds: string[] = [];
  const removedSetIds: string[] = [];
  const matchedSet = new Set(groups.keys());

  for (const templateExercise of templateExercises) {
    const group = groups.get(templateExercise.id);
    const ownSets = templateSetsByExercise.get(templateExercise.id) ?? [];
    if (group) {
      const { plan, removedSetIds: removed } = planMatchedExercise({
        templateExercise,
        templateSets: ownSets,
        group,
        isShort,
        changes,
      });
      plansByKey.set(`t:${templateExercise.id}`, plan);
      removedSetIds.push(...removed);
      continue;
    }

    if (isShort) {
      plansByKey.set(`t:${templateExercise.id}`, {
        kind: 'keep',
        templateExerciseId: templateExercise.id,
        exerciseId: templateExercise.exerciseId,
        exerciseOrder: templateExercise.exerciseOrder,
        sets: ownSets.map((set) => ({
          kind: 'keep',
          templateSetId: set.id,
          setOrder: 0,
        })),
      });
      continue;
    }

    changes.push({
      kind: 'exerciseRemoved',
      exerciseId: templateExercise.exerciseId,
      templateExerciseId: templateExercise.id,
    });
    removedExerciseIds.push(templateExercise.id);
    removedSetIds.push(...ownSets.map((set) => set.id));
  }

  const addedKeys = new Set<string>();
  for (const entry of sequence) {
    if (entry.kind !== 'new') {
      continue;
    }

    const logExercise = entry.logExercise;
    const sets = byOrder(setsByLogExercise.get(logExercise.id) ?? []);
    const leading = leadingWarmupCount(sets);
    const performed = sets.slice(leading).filter((set) => !isNeutralSet(set));
    if (performed.length === 0) {
      continue;
    }

    const key = `n:${logExercise.id}`;
    addedKeys.add(key);
    plansByKey.set(key, {
      kind: 'add',
      logExerciseId: logExercise.id,
      exerciseId: logExercise.exerciseId,
      exerciseOrder: 0,
      ...(logExercise.notes !== undefined ? { notes: logExercise.notes } : {}),
      ...(logExercise.groupId !== undefined ? { groupId: logExercise.groupId } : {}),
      sets: performed.map((set) => ({ kind: 'add', setOrder: 0, ...logSetToNewRoutineSet(set) })),
    });
    changes.push({
      kind: 'exerciseAdded',
      exerciseId: logExercise.exerciseId,
      logExerciseId: logExercise.id,
    });
  }

  const matchedOrder = sequence
    .filter(
      (entry): entry is { kind: 'matched'; templateExerciseId: string } => entry.kind === 'matched'
    )
    .map((entry) => entry.templateExerciseId);
  const routineMatchedOrder = templateExercises
    .map((exercise) => exercise.id)
    .filter((id) => matchedSet.has(id));
  if (matchedOrder.some((id, index) => id !== routineMatchedOrder[index])) {
    changes.push({ kind: 'orderChanged' });
  }

  const keptRoutineIds = templateExercises
    .filter((exercise) => plansByKey.has(`t:${exercise.id}`))
    .map((exercise) => exercise.id);
  const orderedKeys = keptRoutineIds.map((id) => `t:${id}`);
  const matchedPositions: number[] = [];
  orderedKeys.forEach((key, index) => {
    if (matchedSet.has(key.slice(2))) {
      matchedPositions.push(index);
    }
  });
  matchedPositions.forEach((position, index) => {
    orderedKeys[position] = `t:${matchedOrder[index]}`;
  });

  for (const entry of sequence) {
    if (entry.kind !== 'new') {
      continue;
    }

    const key = `n:${entry.logExercise.id}`;
    if (!addedKeys.has(key)) {
      continue;
    }

    const entryIndex = sequence.indexOf(entry);
    let insertAt = 0;
    for (let previous = entryIndex - 1; previous >= 0; previous--) {
      const previousEntry = sequence[previous];
      const previousKey =
        previousEntry.kind === 'matched'
          ? `t:${previousEntry.templateExerciseId}`
          : `n:${previousEntry.logExercise.id}`;
      const position = orderedKeys.indexOf(previousKey);
      if (position !== -1) {
        insertAt = position + 1;
        break;
      }
    }

    orderedKeys.splice(insertAt, 0, key);
  }

  let nextSetOrder = 1;
  const exercises: RoutineExercisePlan[] = orderedKeys.flatMap((key, index) => {
    const plan = plansByKey.get(key);
    if (!plan) {
      return [];
    }

    return [
      {
        ...plan,
        exerciseOrder: index + 1,
        sets: plan.sets.map((set) => ({ ...set, setOrder: nextSetOrder++ })),
      },
    ];
  });

  return {
    hasChanges: changes.length > 0,
    changes,
    plan: { exercises, removedExerciseIds, removedSetIds },
  };
}
