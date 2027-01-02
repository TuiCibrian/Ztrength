export type FoodLoggedEvent = { logDate: number };

type FoodLoggedListener = (event: FoodLoggedEvent) => void;

const listeners = new Set<FoodLoggedListener>();

export function notifyFoodLogged(logs: readonly { date: number }[]): void {
  const dates = logs.map((log) => log.date).filter((date): date is number => Number.isFinite(date));
  if (dates.length === 0) {
    return;
  }

  const event: FoodLoggedEvent = { logDate: Math.max(...dates) };
  for (const listener of [...listeners]) {
    listener(event);
  }
}

export function subscribeFoodLogged(listener: FoodLoggedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resolveFastingFoodPromptEnd(
  logDate: number,
  fast: { startedAt: number },
  now: number
): number | null {
  if (!Number.isFinite(logDate) || !Number.isFinite(now) || logDate < fast.startedAt) {
    return null;
  }

  const end = Math.min(logDate, now);
  return end >= fast.startedAt ? end : null;
}
