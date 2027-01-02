import type { MealType } from '@/database/models/NutritionLog';
import {
  MS_PER_SOLAR_DAY,
  timeOfDayMsInTimezone,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { nutritionRules } from '@/utils/rules/nutrition';

export type UsualFoodRules = {
  lookbackDays: number;
  minHistoryDays: number;
  mealWeight: number;
  weekdayWeight: number;
  hourWeight: number;
  recentWeight: number;
  hourWindowMinutes: number;
  maxUsualShown: number;
  recentLimit: number;
  togetherMinDays: number;
  togetherMinFoods: number;
  togetherMaxFoods: number;
  maxTogetherShown: number;
};

export const USUAL_FOOD_RULES: UsualFoodRules = {
  lookbackDays: nutritionRules.frequentFoods.lookbackDays,
  ...nutritionRules.usualFoods,
};

export type UsualFoodLog = {
  id: string;
  foodId: string;
  date: number;
  timezone?: string | null;
  mealType: MealType;
  amount: number;
  portionId?: string | null;
  groupId?: string | null;
  loggedMealName?: string | null;
  createdAt?: number;
};

export type UsualFoodTarget = {
  mealType: MealType;
  date: Date;
};

export type UsualAmount = {
  amount: number;
  portionId?: string;
  occurrences: number;
  lastDate: number;
};

export type UsualFoodChoice = {
  key: string;
  kind: 'food';
  foodId: string;
  name: string;
  amount: number;
  portionId?: string;
  perServing: boolean;
  gramWeight: number;
  calories: number;
};

export type TogetherFoodEntry = {
  foodId: string;
  name: string;
  amount: number;
  portionId?: string;
  perServing: boolean;
  gramWeight: number;
  calories: number;
};

export type TogetherFoodChoice = {
  key: string;
  kind: 'foods';
  foodIds: string[];
  names: string[];
  entries: TogetherFoodEntry[];
  foodCount: number;
  calories: number;
};

export type TogetherMealChoice = {
  key: string;
  kind: 'meal';
  mealId: string;
  name: string;
  foodCount: number;
  calories: number;
  scale: number;
};

export type TogetherChoice = TogetherFoodChoice | TogetherMealChoice;

export type UsualFoodChoices = {
  hasEnoughHistory: boolean;
  weekday: number;
  weekdayDecides: boolean;
  usual: UsualFoodChoice[];
  together: TogetherChoice[];
  recent: UsualFoodChoice[];
};

export const EMPTY_USUAL_FOOD_CHOICES: UsualFoodChoices = {
  hasEnoughHistory: false,
  weekday: 0,
  weekdayDecides: false,
  usual: [],
  together: [],
  recent: [],
};

export function visibleRecentFoods(
  choices: Pick<UsualFoodChoices, 'usual' | 'together' | 'recent'>
): UsualFoodChoice[] {
  const shown = new Set<string>();
  for (const item of choices.usual) {
    shown.add(item.foodId);
  }

  for (const choice of choices.together) {
    if (choice.kind === 'foods') {
      for (const foodId of choice.foodIds) {
        shown.add(foodId);
      }
    }
  }

  return choices.recent.filter((item) => !shown.has(item.foodId));
}

type WindowLog = UsualFoodLog & {
  dayKey: number;
  daysAgo: number;
  minutes: number;
  weekday: number;
};

function inWindow(
  logs: readonly UsualFoodLog[],
  target: UsualFoodTarget,
  rules: UsualFoodRules
): WindowLog[] {
  const targetDayKey = utcDayKeyFromLocalDate(target.date);
  const result: WindowLog[] = [];

  for (const log of logs) {
    if (!Number.isFinite(log.date)) {
      continue;
    }

    const dayKey = utcNormalizedDayKey(log.date, log.timezone);
    const daysAgo = Math.round((targetDayKey - dayKey) / MS_PER_SOLAR_DAY);
    if (daysAgo < 0 || daysAgo >= rules.lookbackDays) {
      continue;
    }

    result.push({
      ...log,
      dayKey,
      daysAgo,
      minutes: timeOfDayMsInTimezone(log.date, log.timezone) / 60000,
      weekday: new Date(dayKey).getUTCDay(),
    });
  }

  return result;
}

function hourContribution(log: WindowLog, targetMinutes: number, rules: UsualFoodRules): number {
  const raw = Math.abs(log.minutes - targetMinutes);
  const difference = Math.min(raw, 1440 - raw);
  if (difference >= rules.hourWindowMinutes) {
    return 0;
  }

  return rules.hourWeight * (1 - difference / rules.hourWindowMinutes);
}

function recencyContribution(log: WindowLog, rules: UsualFoodRules): number {
  return rules.recentWeight * Math.max(0, 1 - log.daysAgo / rules.lookbackDays);
}

type AmountCount = {
  amount: number;
  portionId?: string;
  count: number;
  lastDate: number;
  lastCreated: number;
  order: number;
};

export function pickUsualAmount(logs: readonly UsualFoodLog[]): UsualAmount | null {
  const counts = new Map<string, AmountCount>();

  logs.forEach((log, index) => {
    if (!Number.isFinite(log.amount) || log.amount <= 0) {
      return;
    }

    const portionId = log.portionId ?? undefined;
    const key = `${log.amount}\u0001${portionId ?? ''}`;
    const lastDate = Number.isFinite(log.date) ? log.date : 0;
    const lastCreated = log.createdAt ?? 0;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      if (
        lastDate > existing.lastDate ||
        (lastDate === existing.lastDate && lastCreated >= existing.lastCreated)
      ) {
        existing.lastDate = lastDate;
        existing.lastCreated = lastCreated;
        existing.order = index;
      }

      return;
    }

    counts.set(key, {
      amount: log.amount,
      portionId,
      count: 1,
      lastDate,
      lastCreated,
      order: index,
    });
  });

  if (counts.size === 0) {
    return null;
  }

  const [top] = [...counts.values()].sort(
    (a, b) =>
      b.count - a.count ||
      b.lastDate - a.lastDate ||
      b.lastCreated - a.lastCreated ||
      b.order - a.order ||
      a.amount - b.amount ||
      (a.portionId ?? '').localeCompare(b.portionId ?? '')
  );

  return {
    amount: top.amount,
    portionId: top.portionId,
    occurrences: top.count,
    lastDate: top.lastDate,
  };
}

export type RankedUsualFood = {
  foodId: string;
  score: number;
  count: number;
  mealCount: number;
  lastDate: number;
  usualAmount: UsualAmount;
};

export type UsualFoodRanking = {
  items: RankedUsualFood[];
  weekday: number;
  weekdayDecides: boolean;
  historyDays: number;
  hasEnoughHistory: boolean;
};

type FoodAccumulator = {
  foodId: string;
  score: number;
  scoreWithoutWeekday: number;
  count: number;
  mealCount: number;
  lastDate: number;
  logs: WindowLog[];
  mealLogs: WindowLog[];
};

function compareRanked(a: RankedUsualFood, b: RankedUsualFood): number {
  return (
    b.score - a.score ||
    b.mealCount - a.mealCount ||
    b.count - a.count ||
    b.lastDate - a.lastDate ||
    a.foodId.localeCompare(b.foodId)
  );
}

export function rankUsualFoods(
  logs: readonly UsualFoodLog[],
  target: UsualFoodTarget,
  rules: UsualFoodRules = USUAL_FOOD_RULES
): UsualFoodRanking {
  const windowLogs = inWindow(logs, target, rules);
  const targetDayKey = utcDayKeyFromLocalDate(target.date);
  const weekday = new Date(targetDayKey).getUTCDay();
  const targetMinutes = target.date.getHours() * 60 + target.date.getMinutes();
  const accumulators = new Map<string, FoodAccumulator>();
  const mealDays = new Set<number>();

  for (const log of windowLogs) {
    const sameMeal = log.mealType === target.mealType;
    if (sameMeal) {
      mealDays.add(log.dayKey);
    }

    let accumulator = accumulators.get(log.foodId);
    if (!accumulator) {
      accumulator = {
        foodId: log.foodId,
        score: 0,
        scoreWithoutWeekday: 0,
        count: 0,
        mealCount: 0,
        lastDate: 0,
        logs: [],
        mealLogs: [],
      };
      accumulators.set(log.foodId, accumulator);
    }

    const base = 1 + (sameMeal ? rules.mealWeight : 0);
    const weekdayPart = log.weekday === weekday ? rules.weekdayWeight : 0;
    const hourPart = hourContribution(log, targetMinutes, rules);
    const recentPart = recencyContribution(log, rules);

    accumulator.score += base + weekdayPart + hourPart + recentPart;
    accumulator.scoreWithoutWeekday += base + hourPart + recentPart;
    accumulator.count += 1;
    accumulator.logs.push(log);
    accumulator.lastDate = Math.max(accumulator.lastDate, log.date);
    if (sameMeal) {
      accumulator.mealCount += 1;
      accumulator.mealLogs.push(log);
    }
  }

  const ranked = [...accumulators.values()]
    .filter((accumulator) => accumulator.mealCount > 0)
    .map((accumulator) => ({
      foodId: accumulator.foodId,
      score: accumulator.score,
      scoreWithoutWeekday: accumulator.scoreWithoutWeekday,
      count: accumulator.count,
      mealCount: accumulator.mealCount,
      lastDate: accumulator.lastDate,
      logs: accumulator.logs,
      mealLogs: accumulator.mealLogs,
    }));

  const items: RankedUsualFood[] = ranked
    .map((item) => ({
      foodId: item.foodId,
      score: item.score,
      count: item.count,
      mealCount: item.mealCount,
      lastDate: item.lastDate,
      usualAmount: (pickUsualAmount(item.mealLogs) ?? pickUsualAmount(item.logs))!,
    }))
    .sort(compareRanked);

  const withoutWeekday = ranked
    .map((item) => ({
      foodId: item.foodId,
      score: item.scoreWithoutWeekday,
      count: item.count,
      mealCount: item.mealCount,
      lastDate: item.lastDate,
      usualAmount: (pickUsualAmount(item.mealLogs) ?? pickUsualAmount(item.logs))!,
    }))
    .sort(compareRanked);

  const weekdayDecides = Boolean(
    items[0] && withoutWeekday[0] && items[0].foodId !== withoutWeekday[0].foodId
  );

  return {
    items,
    weekday,
    weekdayDecides,
    historyDays: mealDays.size,
    hasEnoughHistory: mealDays.size >= rules.minHistoryDays,
  };
}

export type TogetherSet = {
  foodIds: string[];
  days: number;
  lastDay: number;
};

function setKey(foodIds: readonly string[]): string {
  return foodIds.join('\u0001');
}

export function findTogetherSets(
  logs: readonly UsualFoodLog[],
  target: UsualFoodTarget,
  rules: UsualFoodRules = USUAL_FOOD_RULES
): TogetherSet[] {
  const byDay = new Map<number, Set<string>>();
  for (const log of inWindow(logs, target, rules)) {
    if (log.mealType !== target.mealType) {
      continue;
    }

    const foods = byDay.get(log.dayKey) ?? new Set<string>();
    foods.add(log.foodId);
    byDay.set(log.dayKey, foods);
  }

  const days = [...byDay.entries()]
    .filter(([, foods]) => foods.size >= rules.togetherMinFoods)
    .map(([dayKey, foods]) => ({ dayKey, foods }));
  if (days.length < rules.togetherMinDays) {
    return [];
  }

  let previous = new Map<string, { foodIds: string[]; dayKeys: Set<number> }>();
  for (const day of days) {
    for (const foodId of day.foods) {
      const current = previous.get(foodId) ?? { foodIds: [foodId], dayKeys: new Set<number>() };
      current.dayKeys.add(day.dayKey);
      previous.set(foodId, current);
    }
  }

  previous = new Map(
    [...previous].filter(([, entry]) => entry.dayKeys.size >= rules.togetherMinDays)
  );

  const found: TogetherSet[] = [];

  for (let size = 2; size <= rules.togetherMaxFoods; size += 1) {
    if (previous.size === 0) {
      break;
    }

    const previousItems = [...previous.values()];
    const candidates = new Map<string, string[]>();

    if (size === 2) {
      for (let i = 0; i < previousItems.length; i += 1) {
        for (let j = i + 1; j < previousItems.length; j += 1) {
          const foodIds = [previousItems[i].foodIds[0], previousItems[j].foodIds[0]].sort();
          candidates.set(setKey(foodIds), foodIds);
        }
      }
    } else {
      for (let i = 0; i < previousItems.length; i += 1) {
        for (let j = i + 1; j < previousItems.length; j += 1) {
          const a = previousItems[i].foodIds;
          const b = previousItems[j].foodIds;
          if (a.length !== size - 1 || b.length !== size - 1) {
            continue;
          }

          let sharesPrefix = true;
          for (let k = 0; k < size - 2; k += 1) {
            if (a[k] !== b[k]) {
              sharesPrefix = false;
              break;
            }
          }

          if (!sharesPrefix || a[size - 2] === b[size - 2]) {
            continue;
          }

          const foodIds = [...a, b[size - 2]].sort();
          if (foodIds.length === size) {
            candidates.set(setKey(foodIds), foodIds);
          }
        }
      }
    }

    const next = new Map<string, { foodIds: string[]; dayKeys: Set<number> }>();
    for (const [key, foodIds] of candidates) {
      let allSubsetsPresent = true;
      for (let skip = 0; skip < foodIds.length; skip += 1) {
        const subset = foodIds.filter((_, index) => index !== skip);
        if (!previous.has(setKey(subset))) {
          allSubsetsPresent = false;
          break;
        }
      }

      if (!allSubsetsPresent) {
        continue;
      }

      const matchingDays = days.filter((day) => foodIds.every((id) => day.foods.has(id)));
      if (matchingDays.length < rules.togetherMinDays) {
        continue;
      }

      const dayKeys = new Set(matchingDays.map((day) => day.dayKey));
      next.set(key, { foodIds, dayKeys });
      found.push({
        foodIds,
        days: matchingDays.length,
        lastDay: Math.max(...matchingDays.map((day) => day.dayKey)),
      });
    }

    previous = next;
  }

  return found
    .filter(
      (item) =>
        !found.some(
          (other) =>
            other.foodIds.length > item.foodIds.length &&
            item.foodIds.every((id) => other.foodIds.includes(id))
        )
    )
    .sort(
      (a, b) =>
        b.days - a.days ||
        b.lastDay - a.lastDay ||
        b.foodIds.length - a.foodIds.length ||
        setKey(a.foodIds).localeCompare(setKey(b.foodIds))
    );
}

export type RecentFoodRank = {
  foodId: string;
  amount: UsualAmount;
  lastDate: number;
};

export function pickRecentFoods(
  logs: readonly UsualFoodLog[],
  target: UsualFoodTarget,
  rules: UsualFoodRules = USUAL_FOOD_RULES
): RecentFoodRank[] {
  const ordered = inWindow(logs, target, rules)
    .filter((log) => log.mealType === target.mealType)
    .sort(
      (a, b) =>
        b.date - a.date || (b.createdAt ?? 0) - (a.createdAt ?? 0) || b.id.localeCompare(a.id)
    );

  const byFood = new Map<string, WindowLog[]>();
  for (const log of ordered) {
    const existing = byFood.get(log.foodId);
    if (existing) {
      existing.push(log);
    } else {
      byFood.set(log.foodId, [log]);
    }
  }

  const result: RecentFoodRank[] = [];
  for (const [foodId, foodLogs] of byFood) {
    if (result.length >= rules.recentLimit) {
      break;
    }

    const amount = pickUsualAmount(foodLogs);
    if (!amount) {
      continue;
    }

    result.push({ foodId, amount, lastDate: foodLogs[0].date });
  }

  return result;
}

export type UsualFoodAnalysis = {
  weekday: number;
  weekdayDecides: boolean;
  historyDays: number;
  hasEnoughHistory: boolean;
  usual: RankedUsualFood[];
  together: TogetherSet[];
  recent: RecentFoodRank[];
};

export function analyzeUsualFoods(
  logs: readonly UsualFoodLog[],
  target: UsualFoodTarget,
  rules: UsualFoodRules = USUAL_FOOD_RULES
): UsualFoodAnalysis {
  const ranking = rankUsualFoods(logs, target, rules);
  return {
    weekday: ranking.weekday,
    weekdayDecides: ranking.weekdayDecides,
    historyDays: ranking.historyDays,
    hasEnoughHistory: ranking.hasEnoughHistory,
    usual: ranking.items,
    together: findTogetherSets(logs, target, rules),
    recent: pickRecentFoods(logs, target, rules),
  };
}
