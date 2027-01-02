import { nutritionRules } from '@/utils/rules/nutrition';

export const weekendCaloriesRules = nutritionRules.weekendCalories;

export function clampWeekendCalorieExtra(value: number): number {
  const { maxExtraKcal, minExtraKcal, stepKcal } = weekendCaloriesRules;
  if (!Number.isFinite(value)) {
    return minExtraKcal;
  }

  const clamped = Math.min(maxExtraKcal, Math.max(minExtraKcal, value));
  const steps = Math.round((clamped - minExtraKcal) / stepKcal);
  return minExtraKcal + steps * stepKcal;
}

export function parseWeekendCalorieExtra(raw: string): number {
  if (raw.trim() === '') {
    return weekendCaloriesRules.minExtraKcal;
  }

  const value = Number(raw);
  return Number.isFinite(value)
    ? clampWeekendCalorieExtra(value)
    : weekendCaloriesRules.minExtraKcal;
}

export function serializeWeekendCalorieExtra(value: number): string {
  return String(clampWeekendCalorieExtra(value));
}
