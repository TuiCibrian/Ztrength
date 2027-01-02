export type RecipeTimer = {
  id: string;
  mealId: string;
  stepIndex: number;
  durationSeconds: number;
  endAt: number;
};

export const RECIPE_TIMER_NOTIFICATION_PREFIX = 'recipe-timer-';
export const RECIPE_TIMER_FINISHED_TTL_MS = 60 * 60 * 1000;

export function recipeTimerNotificationId(timerId: string): string {
  return `${RECIPE_TIMER_NOTIFICATION_PREFIX}${timerId}`;
}

export function createRecipeTimer(input: {
  id: string;
  mealId: string;
  stepIndex: number;
  durationSeconds: number;
  nowMs: number;
}): RecipeTimer {
  return {
    id: input.id,
    mealId: input.mealId,
    stepIndex: input.stepIndex,
    durationSeconds: input.durationSeconds,
    endAt: input.nowMs + input.durationSeconds * 1000,
  };
}

export function recipeTimerRemainingSeconds(timer: RecipeTimer, nowMs: number): number {
  if (!Number.isFinite(timer.endAt) || !Number.isFinite(nowMs)) {
    return 0;
  }

  return Math.max(0, Math.ceil((timer.endAt - nowMs) / 1000));
}

export function isRecipeTimerRunning(timer: RecipeTimer, nowMs: number): boolean {
  return Number.isFinite(timer.endAt) && timer.endAt > nowMs;
}

export function isRecipeTimerFinished(timer: RecipeTimer, nowMs: number): boolean {
  return Number.isFinite(timer.endAt) && Number.isFinite(nowMs) && timer.endAt <= nowMs;
}

function isRecipeTimerRetained(timer: RecipeTimer, nowMs: number): boolean {
  if (!Number.isFinite(timer.endAt) || !Number.isFinite(nowMs)) {
    return false;
  }

  return timer.endAt > nowMs || nowMs - timer.endAt <= RECIPE_TIMER_FINISHED_TTL_MS;
}

export function pruneRecipeTimers(timers: readonly RecipeTimer[], nowMs: number): RecipeTimer[] {
  return timers.filter((timer) => isRecipeTimerRetained(timer, nowMs));
}

export function addOrReplaceRecipeTimer(
  timers: readonly RecipeTimer[],
  timer: RecipeTimer
): RecipeTimer[] {
  const filtered = timers.filter(
    (item) => !(item.mealId === timer.mealId && item.stepIndex === timer.stepIndex)
  );

  return [...filtered, timer];
}

export function removeRecipeTimer(timers: readonly RecipeTimer[], timerId: string): RecipeTimer[] {
  return timers.filter((timer) => timer.id !== timerId);
}

function isRecipeTimer(value: unknown): value is RecipeTimer {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const timer = value as Partial<RecipeTimer>;

  return (
    typeof timer.id === 'string' &&
    timer.id.length > 0 &&
    typeof timer.mealId === 'string' &&
    timer.mealId.length > 0 &&
    typeof timer.stepIndex === 'number' &&
    Number.isInteger(timer.stepIndex) &&
    timer.stepIndex >= 0 &&
    typeof timer.durationSeconds === 'number' &&
    Number.isFinite(timer.durationSeconds) &&
    timer.durationSeconds > 0 &&
    typeof timer.endAt === 'number' &&
    Number.isFinite(timer.endAt) &&
    timer.endAt > 0
  );
}

export function parseRecipeTimers(raw: string | null | undefined): RecipeTimer[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seen = new Set<string>();
    const timers: RecipeTimer[] = [];
    for (const value of parsed) {
      if (!isRecipeTimer(value) || seen.has(value.id)) {
        continue;
      }

      seen.add(value.id);
      timers.push({
        id: value.id,
        mealId: value.mealId,
        stepIndex: value.stepIndex,
        durationSeconds: value.durationSeconds,
        endAt: value.endAt,
      });
    }

    return timers;
  } catch {
    return [];
  }
}

export function serializeRecipeTimers(timers: readonly RecipeTimer[]): string {
  return JSON.stringify(timers);
}

export function recipeTimerClockParts(totalSeconds: number): {
  minutes: number;
  seconds: number;
} {
  const seconds = Math.max(0, Math.round(totalSeconds));

  return { minutes: Math.floor(seconds / 60), seconds: seconds % 60 };
}
