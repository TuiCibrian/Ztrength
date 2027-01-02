import { trainingRules } from '@/utils/rules/training';

export const activityRules = trainingRules.activity;

export const ACTIVITY_EFFORTS = ['easy', 'normal', 'hard'] as const;
export type ActivityEffort = (typeof ACTIVITY_EFFORTS)[number];

export const ACTIVITY_DRAWINGS = Object.keys(activityRules.sports);

export function isActivityEffort(value: unknown): value is ActivityEffort {
  return typeof value === 'string' && (ACTIVITY_EFFORTS as readonly string[]).includes(value);
}

export function isActivityDrawing(value: unknown): value is string {
  return typeof value === 'string' && Object.hasOwn(activityRules.sports, value);
}

export function hasSport(sport: string): boolean {
  return Object.hasOwn(activityRules.sports, sport);
}

export function metForSport(sport: string, effort: ActivityEffort): number | null {
  if (!hasSport(sport)) {
    return null;
  }

  return activityRules.sports[sport].met[effort];
}

export function customMetFor(effort: ActivityEffort): number {
  return activityRules.customMet[effort];
}

export function metForActivity(sport: string, effort: ActivityEffort): number {
  return metForSport(sport, effort) ?? customMetFor(effort);
}

export function stepsPerMinuteForSport(sport: string): number {
  return hasSport(sport) ? activityRules.sports[sport].stepsPerMinute : 0;
}

export function sportInvolvesSteps(sport: string): boolean {
  return stepsPerMinuteForSport(sport) > 0;
}

export function stepsDuringActivity(sport: string, durationS: number): number {
  if (!Number.isFinite(durationS) || durationS <= 0) {
    return 0;
  }

  return Math.round(stepsPerMinuteForSport(sport) * (durationS / 60));
}

export function stepsToKcal(steps: number): number {
  if (!Number.isFinite(steps) || steps <= 0) {
    return 0;
  }

  return steps * activityRules.kcalPerStep;
}

export function netKcalFromMet(met: number, weightKg: number, durationS: number): number {
  if (
    !Number.isFinite(met) ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(durationS) ||
    weightKg <= 0 ||
    durationS <= 0
  ) {
    return 0;
  }

  const netMet = Math.max(0, met - activityRules.restMet);
  return (netMet * 3.5 * weightKg * (durationS / 60)) / 200;
}

export type ActivityEnergyInput = {
  sport: string;
  effort: ActivityEffort;
  weightKg: number;
  durationS?: number;
  durationMs?: number;
  caloriesOverride?: number;
  met?: number;
};

export function estimateActivityKcal(input: ActivityEnergyInput): number {
  if (
    input.caloriesOverride !== undefined &&
    Number.isFinite(input.caloriesOverride) &&
    input.caloriesOverride > 0
  ) {
    return Math.round(input.caloriesOverride);
  }

  const durationS =
    input.durationS !== undefined ? input.durationS : (input.durationMs ?? 0) / 1000;
  const met = input.met ?? metForActivity(input.sport, input.effort);
  return Math.round(netKcalFromMet(met, input.weightKg, durationS));
}

export function sportIdsForHealthType(healthType: string): string[] {
  return Object.entries(activityRules.sports)
    .filter(([, entry]) => entry.healthTypes.includes(healthType))
    .map(([id]) => id);
}

export function areSportsCompatible(first: string, second: string): boolean {
  if (first === second) {
    return true;
  }

  const firstEntry = Object.hasOwn(activityRules.sports, first)
    ? activityRules.sports[first]
    : null;
  const secondEntry = Object.hasOwn(activityRules.sports, second)
    ? activityRules.sports[second]
    : null;
  if (!firstEntry || !secondEntry) {
    return false;
  }

  return firstEntry.healthTypes.some((type) => secondEntry.healthTypes.includes(type));
}
