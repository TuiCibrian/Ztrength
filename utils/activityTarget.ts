import { CALORIES_FOR_CARBS } from '@/constants/nutrition';
import type { ActivityEffort } from '@/utils/activityEnergy';
import { estimateActivityKcal, stepsDuringActivity, stepsToKcal } from '@/utils/activityEnergy';
import type { CardioActivity, CardioCaloriesSource } from '@/utils/cardioEnergy';
import { isCardioRunWalk } from '@/utils/cardioEnergy';
import { KJ_PER_KCAL } from '@/utils/energyUnit';
import { nutritionRules } from '@/utils/rules/nutrition';
import { workoutDurationMs } from '@/utils/workoutDuration';

export const activityTargetRules = nutritionRules.activityTarget;

const WALK_COEFFICIENT = 0.1;
const RUN_COEFFICIENT = 0.2;
const KCAL_PER_LITRE_O2 = 5;

export type ActivityEnergyUnit = 'kcal' | 'kj';

export type CardioNetInput = {
  activity: CardioActivity;
  distanceM: number;
  durationS: number;
  storedKcal?: number | null;
  bodyMassKg?: number | null;
  caloriesSource?: CardioCaloriesSource | null;
  caloriesEstimateWeightKg?: number | null;
};

function positiveFinite(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function cardioNetKcal(
  activity: CardioActivity,
  distanceM: number,
  durationS: number,
  bodyMassKg: number
): number {
  const speed = distanceM / (durationS / 60);
  const coefficient = activity === 'run' ? RUN_COEFFICIENT : WALK_COEFFICIENT;
  const minutes = durationS / 60;
  return ((coefficient * speed * bodyMassKg * minutes) / 1000) * KCAL_PER_LITRE_O2;
}

export function netCardioKcal({
  activity,
  distanceM,
  durationS,
  storedKcal,
  bodyMassKg,
  caloriesSource,
  caloriesEstimateWeightKg,
}: CardioNetInput): number {
  const stored =
    typeof storedKcal === 'number' && Number.isFinite(storedKcal) && storedKcal > 0
      ? Math.round(storedKcal)
      : null;
  const weight = positiveFinite(bodyMassKg);
  const estimateWeight = positiveFinite(caloriesEstimateWeightKg);
  const hasCardioFacts = distanceM > 0 && durationS > 0;

  if (stored !== null) {
    if (caloriesSource !== 'app_estimate' || !hasCardioFacts || estimateWeight === null) {
      return stored;
    }

    return Math.round(cardioNetKcal(activity, distanceM, durationS, estimateWeight));
  }

  if (!hasCardioFacts) {
    return 0;
  }

  const netWeight = estimateWeight ?? weight;
  return netWeight === null
    ? 0
    : Math.round(cardioNetKcal(activity, distanceM, durationS, netWeight));
}

export type ActivityLogFacts = {
  id: string;
  name: string;
  startedAt: number;
  completedAt?: number | null;
  pausedMs?: number | null;
  activity?: string | null;
  effort?: ActivityEffort | null;
  caloriesBurned?: number | null;
  caloriesSource?: CardioCaloriesSource | null;
  caloriesEstimateWeightKg?: number | null;
  distanceM?: number | null;
  bodyMassKg?: number | null;
};

export type ActivityContribution = {
  id: string;
  kind: 'workout' | 'sport';
  name: string;
  durationMinutes: number;
  calories: number;
  estimatedSteps: number;
  startedAt: number;
};

function roundedPositive(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

export function activityLogContribution(log: ActivityLogFacts): ActivityContribution | null {
  if (
    typeof log.completedAt !== 'number' ||
    !Number.isFinite(log.completedAt) ||
    !Number.isFinite(log.startedAt)
  ) {
    return null;
  }

  const durationS = Math.max(
    0,
    workoutDurationMs({
      startedAt: log.startedAt,
      completedAt: log.completedAt,
      pausedMs: log.pausedMs,
    }) / 1000
  );
  const activity = typeof log.activity === 'string' ? log.activity.trim() : '';
  const isActivityLog = activity.length > 0;
  const bodyMassKg =
    typeof log.bodyMassKg === 'number' && Number.isFinite(log.bodyMassKg) && log.bodyMassKg > 0
      ? log.bodyMassKg
      : null;
  let calories = 0;

  if (isActivityLog && isCardioRunWalk(activity, log.effort) && (log.distanceM ?? 0) > 0) {
    calories = netCardioKcal({
      activity,
      distanceM: log.distanceM!,
      durationS,
      storedKcal: log.caloriesBurned,
      bodyMassKg,
      caloriesSource: log.caloriesSource,
      caloriesEstimateWeightKg: log.caloriesEstimateWeightKg,
    });
  } else if (isActivityLog) {
    const stored = roundedPositive(log.caloriesBurned);
    if (stored > 0) {
      calories = stored;
    } else if (log.effort && durationS > 0 && bodyMassKg !== null) {
      calories = estimateActivityKcal({
        sport: activity,
        effort: log.effort,
        weightKg: bodyMassKg,
        durationS,
      });
    }
  } else {
    calories = roundedPositive(log.caloriesBurned);
  }

  return {
    id: log.id,
    kind: isActivityLog ? 'sport' : 'workout',
    name: log.name,
    durationMinutes: durationS > 0 ? Math.max(1, Math.round(durationS / 60)) : 0,
    calories: Math.max(0, Math.round(calories)),
    estimatedSteps: isActivityLog ? stepsDuringActivity(activity, durationS) : 0,
    startedAt: log.startedAt,
  };
}

export type ActivityDayInput = {
  contributions: readonly ActivityContribution[];
  rawSteps?: number | null;
  countSteps: boolean;
};

export type ActivityDay = {
  contributions: ActivityContribution[];
  rows: ActivityContribution[];
  rawSteps: number | null;
  estimatedStepsDuringActivities: number;
  countedSteps: number;
  stepsKcal: number;
  stepsRow: { steps: number; kcal: number } | null;
  totalKcal: number;
  hasRecord: boolean;
};

export function buildActivityDay({
  contributions,
  rawSteps,
  countSteps,
}: ActivityDayInput): ActivityDay {
  const normalizedSteps =
    typeof rawSteps === 'number' && Number.isFinite(rawSteps) && rawSteps >= 0
      ? Math.max(0, Math.round(rawSteps))
      : null;
  const estimatedStepsDuringActivities = contributions.reduce(
    (sum, contribution) => sum + contribution.estimatedSteps,
    0
  );
  const countedSteps =
    countSteps && normalizedSteps !== null
      ? Math.max(0, normalizedSteps - estimatedStepsDuringActivities)
      : 0;
  const stepsKcal = countSteps ? Math.max(0, Math.round(stepsToKcal(countedSteps))) : 0;
  const rows = contributions.filter((contribution) => contribution.calories > 0);
  const stepsRow =
    countedSteps > 0 && stepsKcal > 0 ? { steps: countedSteps, kcal: stepsKcal } : null;
  const totalKcal =
    rows.reduce((sum, contribution) => sum + contribution.calories, 0) + (stepsRow?.kcal ?? 0);

  return {
    contributions: [...contributions],
    rows,
    rawSteps: normalizedSteps,
    estimatedStepsDuringActivities,
    countedSteps,
    stepsKcal,
    stepsRow,
    totalKcal,
    hasRecord: contributions.length > 0 || (countSteps && normalizedSteps !== null),
  };
}

export function estimateAverageActivity(activityLevel: number): number {
  const level = Number.isFinite(activityLevel)
    ? Math.min(5, Math.max(1, Math.round(activityLevel)))
    : 2;
  const key = String(level) as keyof typeof activityTargetRules.estimatedDailyKcalByLevel;
  return activityTargetRules.estimatedDailyKcalByLevel[key];
}

export type ActivityTargetBase = {
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
};

export type ActivityTargetHistory = {
  dayTotalsKcal: readonly number[];
  recordedDays: number;
};

export type ActivityTargetLimit = 'minimumCalories' | 'zeroCarbs';

export type ComputeActivityTargetInput = {
  base: ActivityTargetBase;
  activityLevel: number;
  today: ActivityDay;
  history: ActivityTargetHistory;
  minimumCalories: number;
  minimumDisabled: boolean;
};

export type ActivityTargetRow =
  | { kind: 'idle'; calories: number }
  | {
      kind: 'workout' | 'sport';
      id: string;
      name: string;
      minutes: number;
      calories: number;
    }
  | { kind: 'steps'; steps: number; calories: number }
  | { kind: 'limit'; limit: ActivityTargetLimit; adjustment: number };

export type ActivityTargetResult = {
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  idleCalories: number;
  averageActivity: number;
  averageActivityEstimated: boolean;
  recordedDays: number;
  todayActivity: number;
  rows: ActivityTargetRow[];
  limitAdjustmentCalories: number;
  limit: ActivityTargetLimit | null;
  minimumCalories: number;
  deltaCalories: number;
  deltaCarbs: number;
  deltaFromIdleCalories: number;
  deltaFromIdleCarbs: number;
  steps: {
    rawSteps: number;
    estimatedDuringActivities: number;
    countedSteps: number;
    kcal: number;
  } | null;
  hasWorkoutOrSportActivity: boolean;
  hasStepsActivity: boolean;
};

export function computeActivityTarget({
  base,
  activityLevel,
  today,
  history,
  minimumCalories,
  minimumDisabled,
}: ComputeActivityTargetInput): ActivityTargetResult {
  const averageActivityEstimated = history.recordedDays < activityTargetRules.minRecordDays;
  const averageActivity = averageActivityEstimated
    ? estimateAverageActivity(activityLevel)
    : Math.round(
        history.dayTotalsKcal.reduce((sum, value) => sum + value, 0) /
          activityTargetRules.lookbackDays
      );
  const idleCalories = base.totalCalories - averageActivity;
  const unclampedCalories = idleCalories + today.totalKcal;
  const minimumFloor = minimumDisabled ? 0 : Math.max(0, Math.round(minimumCalories));
  const zeroCarbsFloor = base.totalCalories - Math.max(0, base.carbs) * CALORIES_FOR_CARBS;
  const lowerBound = Math.max(0, minimumFloor, zeroCarbsFloor);
  let totalCalories = unclampedCalories;
  let limitAdjustmentCalories = 0;
  let limit: ActivityTargetLimit | null = null;

  if (unclampedCalories < lowerBound) {
    totalCalories = lowerBound;
    limitAdjustmentCalories = totalCalories - unclampedCalories;
    limit =
      !minimumDisabled && minimumFloor > 0 && minimumFloor >= zeroCarbsFloor
        ? 'minimumCalories'
        : 'zeroCarbs';
  }

  const deltaCalories = totalCalories - base.totalCalories;
  const carbs = Math.max(0, base.carbs + deltaCalories / CALORIES_FOR_CARBS);
  const deltaCarbs = carbs - base.carbs;
  const deltaFromIdleCalories = totalCalories - idleCalories;
  const deltaFromIdleCarbs = deltaFromIdleCalories / CALORIES_FOR_CARBS;
  const rows: ActivityTargetRow[] = [
    { kind: 'idle', calories: idleCalories },
    ...today.rows.map((contribution): ActivityTargetRow => ({
      kind: contribution.kind,
      id: contribution.id,
      name: contribution.name,
      minutes: contribution.durationMinutes,
      calories: contribution.calories,
    })),
    ...(today.stepsRow
      ? [
          {
            kind: 'steps' as const,
            steps: today.stepsRow.steps,
            calories: today.stepsRow.kcal,
          },
        ]
      : []),
    ...(limitAdjustmentCalories > 0 && limit
      ? [{ kind: 'limit' as const, limit, adjustment: limitAdjustmentCalories }]
      : []),
  ];

  return {
    totalCalories,
    protein: base.protein,
    carbs,
    fats: base.fats,
    fiber: base.fiber,
    idleCalories,
    averageActivity,
    averageActivityEstimated,
    recordedDays: history.recordedDays,
    todayActivity: today.totalKcal,
    rows,
    limitAdjustmentCalories,
    limit,
    minimumCalories: minimumFloor,
    deltaCalories,
    deltaCarbs,
    deltaFromIdleCalories,
    deltaFromIdleCarbs,
    steps:
      today.rawSteps === null
        ? null
        : {
            rawSteps: today.rawSteps,
            estimatedDuringActivities: today.estimatedStepsDuringActivities,
            countedSteps: today.countedSteps,
            kcal: today.stepsKcal,
          },
    hasWorkoutOrSportActivity: today.rows.length > 0,
    hasStepsActivity: today.stepsRow !== null,
  };
}

export function displayActivityEnergyAmounts(
  valuesKcal: readonly number[],
  unit: ActivityEnergyUnit
): number[] {
  if (unit === 'kcal') {
    return valuesKcal.map((value) => Math.round(value));
  }

  const rounded = valuesKcal.map((value) => Math.round(value * KJ_PER_KCAL));
  if (rounded.length === 0) {
    return [];
  }

  const total = rounded[rounded.length - 1];
  const rowSum = rounded
    .slice(0, rounded.length - 1)
    .reduce((accumulator, value) => accumulator + value, 0);
  rounded[0] += total - rowSum;
  return rounded;
}
