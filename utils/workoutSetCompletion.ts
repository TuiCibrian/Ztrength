export const WORKOUT_SET_COMPLETION_STATUSES = ['planned', 'performed', 'skipped'] as const;

export type WorkoutSetCompletionStatus = (typeof WORKOUT_SET_COMPLETION_STATUSES)[number];

export type WorkoutSetCompletionState = {
  completionStatus?: WorkoutSetCompletionStatus | null;
};

export function isPerformedWorkoutSet(set: WorkoutSetCompletionState): boolean {
  return set.completionStatus === 'performed';
}

export const WORKOUT_SET_TYPES = ['normal', 'warmup', 'drop_set', 'failure'] as const;

export type WorkoutSetType = (typeof WORKOUT_SET_TYPES)[number];

export const WARMUP_SET_TYPE = 'warmup';
export const DROP_SET_TYPE = 'drop_set';
export const FAILURE_SET_TYPE = 'failure';

export type WorkoutSetTypeState = {
  setType?: string | null;
};

export function isWorkoutSetType(value: unknown): value is WorkoutSetType {
  return WORKOUT_SET_TYPES.includes(value as WorkoutSetType);
}

export function isWarmupSet(set: WorkoutSetTypeState): boolean {
  return set.setType === WARMUP_SET_TYPE;
}

export function isDropSet(set: WorkoutSetTypeState): boolean {
  return set.setType === DROP_SET_TYPE;
}

export function isFailureSet(set: WorkoutSetTypeState): boolean {
  return set.setType === FAILURE_SET_TYPE;
}

export function isNumberedWorkoutSet(set: WorkoutSetTypeState): boolean {
  return !isWarmupSet(set) && !isDropSet(set) && !isFailureSet(set);
}

export const WORKOUT_SET_TYPE_NAME_KEYS = {
  normal: 'trainingFlow.setTypes.normal',
  warmup: 'trainingFlow.setTypes.warmup',
  drop_set: 'trainingFlow.setTypes.drop_set',
  failure: 'trainingFlow.setTypes.failure',
} as const satisfies Record<WorkoutSetType, string>;

export const WORKOUT_SET_TYPE_HINT_KEYS = {
  normal: 'trainingFlow.setTypes.normalHint',
  warmup: 'trainingFlow.setTypes.warmupHint',
  drop_set: 'trainingFlow.setTypes.dropSetHint',
  failure: 'trainingFlow.setTypes.failureHint',
} as const satisfies Record<WorkoutSetType, string>;

export const WORKOUT_SET_TYPE_SHORT_KEYS = {
  warmup: 'trainingFlow.warmupShort',
  drop_set: 'trainingFlow.dropSetShort',
  failure: 'trainingFlow.failureShort',
} as const;

export function workoutSetTypeNameKey(setType: string | null | undefined): string {
  return isWorkoutSetType(setType)
    ? WORKOUT_SET_TYPE_NAME_KEYS[setType]
    : WORKOUT_SET_TYPE_NAME_KEYS.normal;
}

export function workoutSetTypeHintKey(setType: string | null | undefined): string {
  return isWorkoutSetType(setType)
    ? WORKOUT_SET_TYPE_HINT_KEYS[setType]
    : WORKOUT_SET_TYPE_HINT_KEYS.normal;
}

export function workoutSetBadgeKey(setType: string | null | undefined): string | null {
  return isWorkoutSetType(setType) && setType !== 'normal'
    ? WORKOUT_SET_TYPE_SHORT_KEYS[setType]
    : null;
}

export function isWorkingSet(set: WorkoutSetCompletionState & WorkoutSetTypeState): boolean {
  return isPerformedWorkoutSet(set) && !isWarmupSet(set);
}

export function isSkippedWorkoutSet(set: WorkoutSetCompletionState): boolean {
  return set.completionStatus === 'skipped';
}

export function isResolvedWorkoutSet(set: WorkoutSetCompletionState): boolean {
  return set.completionStatus === 'performed' || set.completionStatus === 'skipped';
}

export function isPlannedWorkoutSet(set: WorkoutSetCompletionState): boolean {
  return set.completionStatus === 'planned';
}

export type OrderedWorkoutSet = WorkoutSetCompletionState &
  WorkoutSetTypeState & {
    id?: string;
    logExerciseId?: string;
    setOrder: number;
  };

export function nextPlannedSet<T extends OrderedWorkoutSet>(
  sets: readonly T[],
  set: Pick<T, 'id' | 'logExerciseId' | 'setOrder'>
): T | null {
  return (
    sets
      .filter(
        (row) =>
          row.logExerciseId === set.logExerciseId &&
          row.id !== set.id &&
          row.completionStatus === 'planned' &&
          row.setOrder > set.setOrder
      )
      .sort((a, b) => a.setOrder - b.setOrder)[0] ?? null
  );
}

export function nextPlannedSetIsDrop<T extends OrderedWorkoutSet>(
  sets: readonly T[],
  set: Pick<T, 'id' | 'logExerciseId' | 'setOrder'>
): boolean {
  const next = nextPlannedSet(sets, set);
  return next != null && isDropSet(next);
}

export function isWorkoutSetCompletionStatus(value: unknown): value is WorkoutSetCompletionStatus {
  return WORKOUT_SET_COMPLETION_STATUSES.includes(value as WorkoutSetCompletionStatus);
}

export function isValidWorkoutSetDifficultyLevel(value: number | null | undefined): boolean {
  return value == null || (Number.isFinite(value) && value >= 1 && value <= 10);
}

export function assertValidWorkoutSetDifficultyLevel(value: number | null | undefined): void {
  if (!isValidWorkoutSetDifficultyLevel(value)) {
    throw new Error('Difficulty level must be between 1 and 10');
  }
}

type LegacyWorkoutSetCompletionInput = {
  difficultyLevel?: number | null;
  isSkipped?: boolean | null;
  workoutCompleted: boolean;
  workoutHasTemplate: boolean;
};

export function inferLegacyWorkoutSetCompletionStatus({
  difficultyLevel,
  isSkipped,
  workoutCompleted,
  workoutHasTemplate,
}: LegacyWorkoutSetCompletionInput): WorkoutSetCompletionStatus {
  if (isSkipped) {
    return 'skipped';
  }

  if ((difficultyLevel ?? 0) > 0) {
    return 'performed';
  }

  if (!workoutCompleted) {
    return 'planned';
  }

  return workoutHasTemplate ? 'skipped' : 'performed';
}
