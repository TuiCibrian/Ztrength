import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type { NutritionTargetMode } from '@/database/models/NutritionGoal';
import type NutritionTargetPeriod from '@/database/models/NutritionTargetPeriod';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { localDayStartMs } from '@/utils/calendarDate';
import { resolveDailyMacros, type ResolvedMacros } from '@/utils/dynamicNutritionTarget';
import { getMinCalories } from '@/utils/nutritionCalculator';
import {
  planTrainingDayCarbs,
  type TrainingDayCarbPlan,
  type TrainingDayKind,
  trainingDayKind,
} from '@/utils/trainingDayCarbs';

export type NutritionTargets = Pick<
  ResolvedMacros,
  'totalCalories' | 'protein' | 'carbs' | 'fats' | 'fiber'
>;
export type ResolvedNutritionTargets = NutritionTargets & {
  mode: NutritionTargetMode;
  effectiveFrom?: number;
  sourceReviewId?: string;
  isDynamic: boolean;
  usedEmpiricalData: boolean;
  tdee: number;
  dayKind?: TrainingDayKind;
};
export const nutritionTargetMode = (
  goal: Pick<NutritionGoal, 'targetMode' | 'isDynamic'>
): NutritionTargetMode => goal.targetMode ?? (goal.isDynamic ? 'daily' : 'manual');
export const storedNutritionTargets = (goal: NutritionTargets): NutritionTargets => ({
  totalCalories: goal.totalCalories,
  protein: goal.protein,
  carbs: goal.carbs,
  fats: goal.fats,
  fiber: goal.fiber,
});

export class NutritionTargetService {
  static async resolveForDay(
    goal: NutritionGoal,
    date: Date = new Date()
  ): Promise<ResolvedNutritionTargets> {
    const [base, trainingDays] = await Promise.all([
      this.resolve(goal, date),
      SettingsService.get(SETTINGS.trainingCarbDays),
    ]);
    const plan = await this.trainingDayPlan(base, trainingDays);
    if (!plan) {
      return base;
    }

    const dayKind = trainingDayKind(date, trainingDays);
    return { ...base, ...plan[dayKind], dayKind };
  }

  static async trainingDayPlan(
    base: Pick<NutritionTargets, 'totalCalories' | 'carbs'>,
    trainingDays: readonly number[]
  ): Promise<TrainingDayCarbPlan | null> {
    if (trainingDays.length === 0) {
      return null;
    }

    const [user, minimumDisabled] = await Promise.all([
      UserService.getCurrentUser(),
      SettingsService.getDisableMinimumCalories(),
    ]);
    const minimum = minimumDisabled ? 0 : getMinCalories(calculationProfile(user).gender);

    return planTrainingDayCarbs(base, trainingDays, minimum);
  }

  static async resolve(
    goal: NutritionGoal,
    date: Date = new Date()
  ): Promise<ResolvedNutritionTargets> {
    const mode = nutritionTargetMode(goal);
    const day = localDayStartMs(date);
    const rows = await database
      .get<NutritionTargetPeriod>('nutrition_target_periods')
      .query(
        Q.where('nutrition_goal_id', goal.id),
        Q.where('effective_from', Q.lte(day)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('effective_from', Q.desc)
      )
      .fetch();
    const period = rows.find(
      (row) => row.effectiveFrom <= day && (row.effectiveUntil == null || row.effectiveUntil > day)
    );
    if (period) {
      return {
        ...storedNutritionTargets(period),
        mode: 'weekly',
        isDynamic: false,
        usedEmpiricalData: false,
        tdee: 0,
        effectiveFrom: period.effectiveFrom,
        sourceReviewId: period.sourceReviewId,
      };
    }

    if (mode === 'daily') {
      const calculated = await resolveDailyMacros(goal, date);
      return {
        ...storedNutritionTargets(goal),
        ...calculated,
        mode,
        isDynamic: true,
        usedEmpiricalData: calculated?.usedEmpiricalData ?? false,
        tdee: calculated?.tdee ?? 0,
      };
    }

    return {
      ...storedNutritionTargets(goal),
      mode,
      isDynamic: false,
      usedEmpiricalData: false,
      tdee: 0,
    };
  }

  static preparePeriod(
    goalId: string,
    targets: NutritionTargets,
    effectiveFrom: number,
    now: number,
    sourceReviewId?: string
  ): NutritionTargetPeriod {
    this.validateTargets(targets);
    return database
      .get<NutritionTargetPeriod>('nutrition_target_periods')
      .prepareCreate((record) => {
        record.nutritionGoalId = goalId;
        record.effectiveFrom = effectiveFrom;
        record.totalCalories = targets.totalCalories;
        record.protein = targets.protein;
        record.carbs = targets.carbs;
        record.fats = targets.fats;
        record.fiber = targets.fiber;
        record.sourceReviewId = sourceReviewId;
        record.createdAt = now;
        record.updatedAt = now;
      });
  }

  static validateTargets(targets: NutritionTargets): void {
    if (
      ![targets.totalCalories, targets.protein, targets.carbs, targets.fats, targets.fiber].every(
        (value) => Number.isFinite(value) && value >= 0
      ) ||
      targets.totalCalories <= 0
    ) {
      throw new Error('Invalid nutrition targets');
    }
  }
}
