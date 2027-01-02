import { MS_PER_SOLAR_DAY, utcNormalizedDayKey } from '@/utils/calendarDate';
import { isWeeklyFastingPlan } from '@/utils/fasting/plans';
import type { FastingRecord } from '@/utils/fasting/types';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export type FastingStreakFast = Pick<
  FastingRecord,
  'startedAt' | 'endedAt' | 'timezone' | 'planId' | 'targetMinutes'
>;

export type FastingStreakOptions = {
  planId?: string | null;
  weeklyDays?: readonly number[];
};

function reachedTarget(fast: FastingStreakFast): boolean {
  if (fast.endedAt == null || !Number.isFinite(fast.endedAt) || fast.endedAt < fast.startedAt) {
    return false;
  }

  if (!Number.isFinite(fast.targetMinutes)) {
    return false;
  }

  const targetMs = Math.max(0, fast.targetMinutes) * 60_000;
  return fast.endedAt - fast.startedAt >= targetMs;
}

function weekdayIndexFromDayKey(dayKey: number): number {
  return jsDayToWeekdayIndex(new Date(dayKey).getUTCDay());
}

export function fastingStreakDays(
  fasts: readonly FastingStreakFast[],
  now: number = Date.now(),
  options: FastingStreakOptions = {}
): number {
  const completed = fasts.filter(reachedTarget);
  if (completed.length === 0) {
    return 0;
  }

  const weekly = isWeeklyFastingPlan(options.planId);
  const expectedDays = weekly
    ? new Set(
        (options.weeklyDays ?? []).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      )
    : null;
  if (weekly && (expectedDays?.size ?? 0) === 0) {
    return 0;
  }

  const dayKeys = new Set(
    completed.map((fast) => utcNormalizedDayKey(fast.endedAt as number, fast.timezone))
  );
  const latest = completed.reduce((best, fast) =>
    (fast.endedAt as number) > (best.endedAt as number) ? fast : best
  );
  const timezone = latest.timezone ?? null;
  const todayKey = utcNormalizedDayKey(now, timezone);
  const isExpected = (dayKey: number) =>
    expectedDays === null || expectedDays.has(weekdayIndexFromDayKey(dayKey));

  let cursor = todayKey;
  let streak = 0;
  while (true) {
    if (!isExpected(cursor)) {
      cursor -= MS_PER_SOLAR_DAY;
      continue;
    }

    if (dayKeys.has(cursor)) {
      streak += 1;
      cursor -= MS_PER_SOLAR_DAY;
      continue;
    }

    if (cursor === todayKey) {
      cursor -= MS_PER_SOLAR_DAY;
      continue;
    }

    return streak;
  }
}
