import {
  addOrReplaceRecipeTimer,
  createRecipeTimer,
  isRecipeTimerFinished,
  isRecipeTimerRunning,
  parseRecipeTimers,
  pruneRecipeTimers,
  RECIPE_TIMER_FINISHED_TTL_MS,
  recipeTimerClockParts,
  recipeTimerNotificationId,
  recipeTimerRemainingSeconds,
  removeRecipeTimer,
  serializeRecipeTimers,
} from '@/utils/recipeTimers';

describe('recipe timers', () => {
  const base = { mealId: 'meal-1', nowMs: 1_000_000 };

  it('lives by its end time, even after leaving the app', () => {
    const timer = createRecipeTimer({ ...base, id: 't1', stepIndex: 0, durationSeconds: 480 });
    expect(timer.endAt).toBe(1_480_000);
    expect(recipeTimerRemainingSeconds(timer, 1_010_000)).toBe(470);
    expect(recipeTimerRemainingSeconds(timer, 2_000_000)).toBe(0);
    expect(isRecipeTimerRunning(timer, 1_479_999)).toBe(true);
    expect(isRecipeTimerRunning(timer, 1_480_000)).toBe(false);
    expect(isRecipeTimerFinished(timer, 1_479_999)).toBe(false);
    expect(isRecipeTimerFinished(timer, 1_480_000)).toBe(true);
  });

  it('keeps several timers at once and replaces only the same step of the same recipe', () => {
    const first = createRecipeTimer({ ...base, id: 't1', stepIndex: 0, durationSeconds: 480 });
    const second = createRecipeTimer({ ...base, id: 't2', stepIndex: 1, durationSeconds: 60 });
    const replacement = createRecipeTimer({
      ...base,
      id: 't3',
      stepIndex: 0,
      durationSeconds: 120,
    });
    const otherRecipe = createRecipeTimer({
      ...base,
      id: 't4',
      mealId: 'meal-2',
      stepIndex: 0,
      durationSeconds: 30,
    });

    let timers = addOrReplaceRecipeTimer([], first);
    timers = addOrReplaceRecipeTimer(timers, second);
    timers = addOrReplaceRecipeTimer(timers, otherRecipe);
    expect(timers.map((timer) => timer.id)).toEqual(['t1', 't2', 't4']);

    timers = addOrReplaceRecipeTimer(timers, replacement);
    expect(timers.map((timer) => timer.id)).toEqual(['t2', 't4', 't3']);
  });

  it('keeps finished timers for an hour and drops them after that', () => {
    const running = createRecipeTimer({
      ...base,
      id: 'running',
      stepIndex: 0,
      durationSeconds: 20_000,
    });
    const recent = createRecipeTimer({ ...base, id: 'recent', stepIndex: 1, durationSeconds: 60 });
    const old = createRecipeTimer({ ...base, id: 'old', stepIndex: 2, durationSeconds: 10 });
    const whenRecentJustExpired = recent.endAt + RECIPE_TIMER_FINISHED_TTL_MS;

    expect(
      pruneRecipeTimers([running, recent, old], whenRecentJustExpired).map((timer) => timer.id)
    ).toEqual(['running', 'recent']);
    expect(
      pruneRecipeTimers([running, recent, old], whenRecentJustExpired + 1).map((timer) => timer.id)
    ).toEqual(['running']);
    expect(removeRecipeTimer([running, recent], 'recent').map((timer) => timer.id)).toEqual([
      'running',
    ]);
  });

  it('round-trips stored timers and ignores broken storage', () => {
    const timer = createRecipeTimer({ ...base, id: 't1', stepIndex: 2, durationSeconds: 45 });
    expect(parseRecipeTimers(serializeRecipeTimers([timer]))).toEqual([timer]);
    expect(parseRecipeTimers(null)).toEqual([]);
    expect(parseRecipeTimers('not json')).toEqual([]);
    expect(parseRecipeTimers(JSON.stringify({ timers: [] }))).toEqual([]);
    expect(
      parseRecipeTimers(
        JSON.stringify([
          timer,
          timer,
          { ...timer, id: 'bad', stepIndex: -1 },
          { ...timer, id: 'bad2', endAt: 'soon' },
        ])
      )
    ).toEqual([timer]);
  });

  it('gives every timer its own notification id and clock parts', () => {
    expect(recipeTimerNotificationId('t1')).toBe('recipe-timer-t1');
    expect(recipeTimerNotificationId('t2')).not.toBe(recipeTimerNotificationId('t1'));
    expect(recipeTimerClockParts(0)).toEqual({ minutes: 0, seconds: 0 });
    expect(recipeTimerClockParts(480)).toEqual({ minutes: 8, seconds: 0 });
    expect(recipeTimerClockParts(61)).toEqual({ minutes: 1, seconds: 1 });
  });
});
