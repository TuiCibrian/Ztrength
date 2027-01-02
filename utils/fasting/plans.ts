import { ageInYears } from '@/utils/ageGate';
import { nutritionRules } from '@/utils/rules/nutrition';
import {
  parseTrainingCarbDays,
  serializeTrainingCarbDays,
  toggleTrainingCarbDay,
} from '@/utils/trainingDayCarbs';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export const FASTING_PLANS = nutritionRules.fasting.plans;

export type FastingPlan = (typeof FASTING_PLANS)[number];
export type FastingPlanId = FastingPlan['id'];
export type FastingPlanKind = FastingPlan['kind'];

export const FASTING_PLAN_IDS = FASTING_PLANS.map((plan) => plan.id) as readonly FastingPlanId[];

export const DEFAULT_FASTING_PLAN_ID: FastingPlanId = '16_8';

export const FASTING_WARNING_AGE = nutritionRules.fasting.warningAge;

export function isFastingPlanId(value: unknown): value is FastingPlanId {
  return typeof value === 'string' && (FASTING_PLAN_IDS as readonly string[]).includes(value);
}

export function getFastingPlan(id: string): FastingPlan | undefined {
  return FASTING_PLANS.find((plan) => plan.id === id);
}

export function parseFastingPlanId(raw: string): FastingPlanId {
  return isFastingPlanId(raw) ? raw : DEFAULT_FASTING_PLAN_ID;
}

export function parseFastingWeeklyDays(raw: string): number[] {
  return parseTrainingCarbDays(raw);
}

export function serializeFastingWeeklyDays(days: readonly number[]): string {
  return serializeTrainingCarbDays(days);
}

export function toggleFastingWeeklyDay(days: readonly number[], day: number): number[] {
  return toggleTrainingCarbDay(days, day);
}

export function isWeeklyFastingPlan(planId: string | null | undefined): boolean {
  return !!planId && getFastingPlan(planId)?.kind === 'weekly';
}

export function isUnderFastingWarningAge(
  birthDate: Date | number | null | undefined,
  now: Date = new Date()
): boolean {
  if (birthDate === null || birthDate === undefined) {
    return false;
  }

  const age = ageInYears(birthDate, now);
  return Number.isFinite(age) && age < FASTING_WARNING_AGE;
}

export function isFastingPlanOffered(
  plan: FastingPlan,
  birthDate: Date | number | null | undefined,
  now: Date = new Date()
): boolean {
  return !plan.warning || !isUnderFastingWarningAge(birthDate, now);
}

export function offeredFastingPlans(
  birthDate: Date | number | null | undefined,
  now: Date = new Date()
): FastingPlan[] {
  return FASTING_PLANS.filter((plan) => isFastingPlanOffered(plan, birthDate, now));
}

export function fastingPlanLabel(planId: string): string {
  return planId.replace('_', '/');
}

export function fastingPlanHours(minutes: number): number {
  return Math.round(minutes / 60);
}

export function isWeeklyFastingDay(
  planId: string | null | undefined,
  weeklyDays: readonly number[],
  date: Date
): boolean {
  if (!isWeeklyFastingPlan(planId)) {
    return false;
  }

  return weeklyDays.includes(jsDayToWeekdayIndex(date.getDay()));
}

export function weeklyFastingDaysComplete(planId: string, weeklyDays: readonly number[]): boolean {
  const plan = getFastingPlan(planId);
  if (!plan || plan.kind !== 'weekly') {
    return false;
  }

  const validDays = new Set(parseFastingWeeklyDays(serializeFastingWeeklyDays(weeklyDays)));
  return validDays.size === plan.lowCalorieDays;
}
