import { waterRules } from './rules';

const MS_PER_HOUR = 60 * 60 * 1000;

export type WaterGoalInput = {
  weightKg?: number | null;
  manualGoalMl?: number | null;
  automatic?: boolean;
  workoutDurationMs?: number;
  includeWorkoutBonus?: boolean;
};

export type WaterGoalBreakdown = {
  baseMl: number;
  workoutBonusMl: number;
  totalMl: number;
  source: 'automatic' | 'manual';
};

function validPositive(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function clampManualWaterGoalMl(value: number): number {
  const { manualMinMl, manualMaxMl } = waterRules.goal;
  return Math.min(manualMaxMl, Math.max(manualMinMl, Math.round(value)));
}

export function automaticWaterGoalMl(weightKg: number | null | undefined): number | null {
  if (!validPositive(weightKg)) {
    return null;
  }

  const { mlPerKg, roundingMl } = waterRules.goal;
  return roundToStep(weightKg * mlPerKg, roundingMl);
}

export function workoutWaterBonusMl(workoutDurationMs: number | null | undefined): number {
  if (!validPositive(workoutDurationMs)) {
    return 0;
  }

  const { workoutMlPerHour, workoutRoundingMl } = waterRules.goal;
  return roundToStep((workoutDurationMs / MS_PER_HOUR) * workoutMlPerHour, workoutRoundingMl);
}

export function resolveWaterGoal(input: WaterGoalInput): WaterGoalBreakdown | null {
  const automatic = input.automatic ?? true;
  const autoBase = automatic ? automaticWaterGoalMl(input.weightKg) : null;
  const manualBase = validPositive(input.manualGoalMl)
    ? clampManualWaterGoalMl(input.manualGoalMl)
    : null;

  let baseMl: number | null = autoBase;
  let source: WaterGoalBreakdown['source'] = 'automatic';
  if (baseMl === null) {
    baseMl = manualBase;
    source = 'manual';
  }

  if (baseMl === null) {
    return null;
  }

  const workoutBonusMl =
    input.includeWorkoutBonus === false ? 0 : workoutWaterBonusMl(input.workoutDurationMs);

  return {
    baseMl,
    workoutBonusMl,
    totalMl: baseMl + workoutBonusMl,
    source,
  };
}

export function resolveWaterGoalMl(input: WaterGoalInput): number | null {
  return resolveWaterGoal(input)?.totalMl ?? null;
}
