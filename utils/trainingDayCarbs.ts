import { CALORIES_FOR_CARBS } from '@/constants/nutrition';
import { nutritionRules } from '@/utils/rules/nutrition';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export type TrainingDayKind = 'training' | 'rest';

type CarbTargets = { totalCalories: number; carbs: number };

export type TrainingDayCarbPlan = Record<TrainingDayKind, CarbTargets>;

const DAYS_IN_WEEK = 7;

const isWeekdayIndex = (day: number) => Number.isInteger(day) && day >= 0 && day < DAYS_IN_WEEK;

const sortedUniqueDays = (days: readonly number[]) =>
  [...new Set(days.filter(isWeekdayIndex))].sort((a, b) => a - b);

export function parseTrainingCarbDays(raw: string): number[] {
  return sortedUniqueDays(raw.split(',').flatMap((part) => (part.trim() ? [Number(part)] : [])));
}

export function serializeTrainingCarbDays(days: readonly number[]): string {
  return sortedUniqueDays(days).join(',');
}

export function toggleTrainingCarbDay(days: readonly number[], day: number): number[] {
  return sortedUniqueDays(
    days.includes(day) ? days.filter((entry) => entry !== day) : [...days, day]
  );
}

export function trainingDayKind(date: Date, trainingDays: readonly number[]): TrainingDayKind {
  return trainingDays.includes(jsDayToWeekdayIndex(date.getDay())) ? 'training' : 'rest';
}

export function planTrainingDayCarbs(
  base: CarbTargets,
  trainingDays: readonly number[],
  minimumCalories: number
): TrainingDayCarbPlan | null {
  const trainingCount = sortedUniqueDays(trainingDays).length;
  const restCount = DAYS_IN_WEEK - trainingCount;
  if (trainingCount === 0 || restCount === 0) {
    return null;
  }

  const { maxTrainingDayRaiseShare, maxRestDayCutShare } = nutritionRules.trainingDayCarbs;
  const restCut = Math.floor(
    Math.min(
      base.carbs * maxRestDayCutShare,
      (base.carbs * maxTrainingDayRaiseShare * trainingCount) / restCount,
      (base.totalCalories - minimumCalories) / CALORIES_FOR_CARBS
    )
  );
  const trainingRaise = Math.round((restCut * restCount) / trainingCount);
  if (restCut <= 0 || trainingRaise <= 0) {
    return null;
  }

  const shifted = (grams: number): CarbTargets => ({
    totalCalories: base.totalCalories + grams * CALORIES_FOR_CARBS,
    carbs: base.carbs + grams,
  });

  return { training: shifted(trainingRaise), rest: shifted(-restCut) };
}
