import { CALORIES_FOR_CARBS } from '@/constants/nutrition';
import { nutritionRules } from '@/utils/rules/nutrition';
import { planTrainingDayCarbs, type TrainingDayCarbPlan } from '@/utils/trainingDayCarbs';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';

export const weekCaloriesRules = nutritionRules.weekendCalories;

const WEEK_DAYS = 7;
const WEEKDAY_COUNT = 5;
const WEEKEND_WEEKDAY_INDICES: ReadonlySet<number> = new Set([5, 6]);
const EPSILON = 1e-9;

export type WeekCaloriePlan = {
  averageCalories: number;
  requestedExtraKcal: number;
  extraKcal: number;
  days: number[];
  weekdayCalories: number;
  weekendCalories: number;
  weekTotalCalories: number;
  maxExtraKcal: number;
  floorReached: boolean;
  minimumCalories: number;
};

export type WeekCalorieTrainingInput = {
  baseCarbs: number;
  trainingDays: readonly number[];
  trainingPlan?: TrainingDayCarbPlan | null;
};

export type WeekCaloriePlanInput = {
  baseCalories: number;
  extraKcal?: number;
  minimumCalories?: number;
  baseCarbs?: number;
  trainingDays?: readonly number[];
  trainingPlan?: TrainingDayCarbPlan | null;
};

type TrainingShift = {
  days: ReadonlySet<number>;
  absorbDay: number;
  trainingKcal: number;
  restKcal: number;
  residueKcal: number;
};

type TrainingInput = {
  baseCarbs?: number;
  trainingDays?: readonly number[];
  trainingPlan?: TrainingDayCarbPlan | null;
};

type PlanContext = {
  base: number;
  minimum: number;
  shift: TrainingShift | null;
  weekdayFloors: number[];
  weekendFloor: number;
  maxFloorExtra: number;
};

function normalizedBaseCalories(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function normalizedMinimum(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function validTrainingDays(days: readonly number[] | undefined): number[] {
  if (!days) {
    return [];
  }

  return [
    ...new Set(days.filter((day) => Number.isInteger(day) && day >= 0 && day < WEEK_DAYS)),
  ].sort((first, second) => first - second);
}

function resolveTrainingShift(
  base: number,
  minimum: number,
  { baseCarbs, trainingDays, trainingPlan }: TrainingInput
): TrainingShift | null {
  const days = validTrainingDays(trainingDays);
  if (days.length === 0 || days.length === WEEK_DAYS) {
    return null;
  }

  let plan: TrainingDayCarbPlan | null = null;
  if (trainingPlan !== undefined) {
    plan = trainingPlan;
  } else if (baseCarbs !== undefined && Number.isFinite(baseCarbs) && baseCarbs >= 0) {
    plan = planTrainingDayCarbs({ totalCalories: base, carbs: baseCarbs }, days, minimum);
  }

  if (!plan) {
    return null;
  }

  const trainingRaise = Math.round((plan.training.totalCalories - base) / CALORIES_FOR_CARBS);
  const restCut = Math.round((base - plan.rest.totalCalories) / CALORIES_FOR_CARBS);
  const residueKcal =
    (days.length * trainingRaise - (WEEK_DAYS - days.length) * restCut) * CALORIES_FOR_CARBS;
  const absorbDay = [0, 1, 2, 3, 4, 5, 6].find((day) => !days.includes(day));
  if (absorbDay === undefined) {
    return null;
  }

  return {
    days: new Set(days),
    absorbDay,
    trainingKcal: trainingRaise * CALORIES_FOR_CARBS,
    restKcal: restCut * CALORIES_FOR_CARBS,
    residueKcal,
  };
}

function dayFloor(index: number, shift: TrainingShift | null, minimum: number): number {
  if (!shift) {
    return minimum;
  }

  if (shift.days.has(index)) {
    return minimum - shift.trainingKcal;
  }

  return minimum + shift.restKcal + (index === shift.absorbDay ? shift.residueKcal : 0);
}

function minimumWeekdayPool(floors: readonly number[]): number {
  const low = Math.max(floors[1], floors[2], floors[3], floors[4]);
  const monday = floors[0];
  const common = Math.max(low, monday - 4);
  const remainder = Math.max(0, monday - common);
  return common * WEEKDAY_COUNT + remainder;
}

function maxFloorExtraFor(
  base: number,
  minimum: number,
  shift: TrainingShift | null,
  weekdayFloors: readonly number[]
): number {
  if (!shift) {
    const room = base - minimum;
    return room > 0 ? (room * WEEKDAY_COUNT) / 2 : 0;
  }

  const room = base * WEEKDAY_COUNT - minimumWeekdayPool(weekdayFloors);
  return room > 0 ? room / 2 : 0;
}

function contextFor(
  baseCalories: number,
  minimumCalories: number,
  training: TrainingInput | undefined
): PlanContext {
  const base = normalizedBaseCalories(baseCalories);
  const minimum = normalizedMinimum(minimumCalories);
  const shift = resolveTrainingShift(base, minimum, training ?? {});
  const weekdayFloors = [0, 1, 2, 3, 4].map((index) => dayFloor(index, shift, minimum));
  const weekendFloor = Math.max(dayFloor(5, shift, minimum), dayFloor(6, shift, minimum));
  const maxFloorExtra = maxFloorExtraFor(base, minimum, shift, weekdayFloors);
  return { base, minimum, shift, weekdayFloors, weekendFloor, maxFloorExtra };
}

function maxSelectableForFloor(maxFloor: number): number {
  const { maxExtraKcal, minExtraKcal, stepKcal } = weekCaloriesRules;
  const cap = Math.min(maxFloor, maxExtraKcal);
  if (cap < minExtraKcal + EPSILON) {
    return minExtraKcal;
  }

  const steps = Math.floor((cap - minExtraKcal + EPSILON) / stepKcal);
  return Math.min(maxExtraKcal, minExtraKcal + steps * stepKcal);
}

export function isWeekendWeekdayIndex(weekdayIndex: number): boolean {
  return WEEKEND_WEEKDAY_INDICES.has(weekdayIndex);
}

export function weekdayIndexForDate(date: Date): number {
  return jsDayToWeekdayIndex(date.getDay());
}

export function isWeekendDate(date: Date): boolean {
  return isWeekendWeekdayIndex(weekdayIndexForDate(date));
}

export function maxWeekendExtraForFloor(
  baseCalories: number,
  minimumCalories: number,
  training?: WeekCalorieTrainingInput
): number {
  return contextFor(baseCalories, minimumCalories, training).maxFloorExtra;
}

export function maxSelectableWeekendExtra(
  baseCalories: number,
  minimumCalories: number,
  training?: WeekCalorieTrainingInput
): number {
  const { maxFloorExtra } = contextFor(baseCalories, minimumCalories, training);
  return maxSelectableForFloor(maxFloorExtra);
}

export function planWeekCalories({
  baseCalories,
  extraKcal = 0,
  minimumCalories = 0,
  baseCarbs,
  trainingDays,
  trainingPlan,
}: WeekCaloriePlanInput): WeekCaloriePlan {
  const context = contextFor(baseCalories, minimumCalories, {
    baseCarbs,
    trainingDays,
    trainingPlan,
  });
  const { base, minimum, shift, weekdayFloors, weekendFloor, maxFloorExtra } = context;
  const requested = Number.isFinite(extraKcal) ? Math.max(0, extraKcal) : 0;
  const maxSelectable = maxSelectableForFloor(maxFloorExtra);
  const effective = Math.min(requested, maxSelectable);
  const floorReached =
    maxFloorExtra <= weekCaloriesRules.maxExtraKcal + EPSILON &&
    effective >= maxSelectable - EPSILON;

  if (effective <= EPSILON) {
    const days = shift
      ? Array.from({ length: WEEK_DAYS }, (_, index) =>
          shift.days.has(index) ? base + shift.trainingKcal : base - shift.restKcal
        )
      : Array.from({ length: WEEK_DAYS }, () => base);
    const weekdayCalories = shift
      ? Math.round(
          days.slice(0, WEEKDAY_COUNT).reduce((sum, value) => sum + value, 0) / WEEKDAY_COUNT
        )
      : base;
    const weekendCalories = shift ? Math.round((days[5] + days[6]) / 2) : base;
    return {
      averageCalories: base,
      requestedExtraKcal: requested,
      extraKcal: 0,
      days,
      weekdayCalories,
      weekendCalories,
      weekTotalCalories: shift ? days.reduce((sum, value) => sum + value, 0) : base * WEEK_DAYS,
      maxExtraKcal: maxSelectable,
      floorReached,
      minimumCalories: minimum,
    };
  }

  const weekTotal = Math.round(base * WEEK_DAYS);
  const maxWeekendFromFloor = Math.floor((weekTotal - minimumWeekdayPool(weekdayFloors)) / 2);
  const nominalWeekend = Math.round(base + effective);
  const weekend = Math.max(
    0,
    Math.min(Math.max(nominalWeekend, weekendFloor), maxWeekendFromFloor)
  );
  const pool = weekTotal - weekend * WEEKEND_WEEKDAY_INDICES.size;
  const common = Math.floor(pool / WEEKDAY_COUNT);
  const remainder = pool - common * WEEKDAY_COUNT;
  const plannedDays = [common + remainder, common, common, common, common, weekend, weekend];
  const days = shift
    ? plannedDays.map((value, index) =>
        shift.days.has(index)
          ? value + shift.trainingKcal
          : value - shift.restKcal - (index === shift.absorbDay ? shift.residueKcal : 0)
      )
    : plannedDays;
  const weekdayCalories = shift
    ? Math.round(
        days.slice(0, WEEKDAY_COUNT).reduce((sum, value) => sum + value, 0) / WEEKDAY_COUNT
      )
    : Math.round(pool / WEEKDAY_COUNT);
  const weekendCalories = shift ? Math.round((days[5] + days[6]) / 2) : weekend;

  return {
    averageCalories: base,
    requestedExtraKcal: requested,
    extraKcal: effective,
    days,
    weekdayCalories,
    weekendCalories,
    weekTotalCalories: days.reduce((sum, value) => sum + value, 0),
    maxExtraKcal: maxSelectable,
    floorReached,
    minimumCalories: minimum,
  };
}

export function parseWeekendCalorieEnabledFrom(raw: string): string {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return '';
  }

  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return '';
  }

  return trimmed;
}

export function serializeWeekendCalorieEnabledFrom(value: string): string {
  return parseWeekendCalorieEnabledFrom(value);
}

export function weekendPlanAppliesOn(enabledFromIso: string, date: Date): boolean {
  const enabledFrom = parseWeekendCalorieEnabledFrom(enabledFromIso ?? '');
  if (!enabledFrom) {
    return true;
  }

  if (Number.isNaN(date.getTime())) {
    return false;
  }

  const [year, month, day] = enabledFrom.split('-').map(Number);
  const fromStart = new Date(year, month - 1, day).getTime();
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return dayStart >= fromStart;
}
