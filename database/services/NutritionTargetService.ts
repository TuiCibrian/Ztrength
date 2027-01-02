import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type NutritionGoal from '@/database/models/NutritionGoal';
import type { NutritionTargetMode } from '@/database/models/NutritionGoal';
import type NutritionTargetPeriod from '@/database/models/NutritionTargetPeriod';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import {
  type ActivityContribution,
  activityLogContribution,
  type ActivityTargetResult,
  activityTargetRules,
  buildActivityDay,
  computeActivityTarget,
} from '@/utils/activityTarget';
import { calculationProfile } from '@/utils/calculationProfile';
import {
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  localNextDayStartMsFromDate,
  TIMEZONE_QUERY_BUFFER_MS,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { resolveDailyMacros, type ResolvedMacros } from '@/utils/dynamicNutritionTarget';
import { getMinCalories } from '@/utils/nutritionCalculator';
import {
  planTrainingDayCarbs,
  type TrainingDayCarbPlan,
  type TrainingDayKind,
  trainingDayKind,
} from '@/utils/trainingDayCarbs';
import { storedWeightToKg } from '@/utils/unitConversion';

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
  activity?: ActivityTargetResult;
};
export type ResolvedDayDetails = {
  base: ResolvedNutritionTargets;
  resolved: ResolvedNutritionTargets;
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

const DAILY_STEPS_METRIC_TYPE = 'daily_steps';

export class NutritionTargetService {
  static async resolveForDay(
    goal: NutritionGoal,
    date: Date = new Date()
  ): Promise<ResolvedNutritionTargets> {
    return (await this.resolveForDayDetails(goal, date)).resolved;
  }

  static async resolveForDayDetails(
    goal: NutritionGoal,
    date: Date = new Date()
  ): Promise<ResolvedDayDetails> {
    const [base, trainingDays, activityEnabled, intuitiveEating] = await Promise.all([
      this.resolve(goal, date),
      SettingsService.get(SETTINGS.trainingCarbDays),
      SettingsService.get(SETTINGS.activityTarget),
      SettingsService.get(SETTINGS.intuitiveEatingMode),
    ]);

    if (activityEnabled && !intuitiveEating) {
      const activity = await this.activityAdjustedTarget(base, date);
      return {
        base,
        resolved: {
          ...base,
          totalCalories: activity.totalCalories,
          protein: activity.protein,
          carbs: activity.carbs,
          fats: activity.fats,
          fiber: activity.fiber,
          activity,
        },
      };
    }

    const plan = await this.trainingDayPlan(base, trainingDays);
    if (!plan) {
      return { base, resolved: base };
    }

    const dayKind = trainingDayKind(date, trainingDays);
    return { base, resolved: { ...base, ...plan[dayKind], dayKind } };
  }

  private static async weightAt(timestamp: number): Promise<number | null> {
    const metric = await UserMetricService.getLatestOnOrBefore('weight', timestamp);
    if (!metric) {
      return null;
    }

    const { value, unit } = await metric.getDecrypted();
    return storedWeightToKg(value, unit);
  }

  private static async activityAdjustedTarget(
    base: ResolvedNutritionTargets,
    date: Date
  ): Promise<ActivityTargetResult> {
    const [countSteps, minimumDisabled, user] = await Promise.all([
      SettingsService.get(SETTINGS.activityTargetSteps),
      SettingsService.get(SETTINGS.disableMinimumCalories),
      UserService.getCurrentUser(),
    ]);
    const profile = calculationProfile(user);
    const resolvedMinimum = (base as ResolvedNutritionTargets & { minimumCalories?: number })
      .minimumCalories;
    const minimumCalories = minimumDisabled
      ? 0
      : (resolvedMinimum ?? getMinCalories(profile.gender));
    const { lookbackDays } = activityTargetRules;
    const dayStart = localDayStartMs(date);
    const nextDayStart = localNextDayStartMsFromDate(date);
    const historyStart = localDayKeyPlusCalendarDays(dayStart, -lookbackDays);

    const [logs, stepMetrics] = await Promise.all([
      database
        .get<WorkoutLog>('workout_logs')
        .query(
          Q.where('completed_at', Q.notEq(null)),
          Q.where('deleted_at', Q.eq(null)),
          Q.where('started_at', Q.gte(historyStart - TIMEZONE_QUERY_BUFFER_MS)),
          Q.where('started_at', Q.lt(nextDayStart + TIMEZONE_QUERY_BUFFER_MS))
        )
        .fetch(),
      UserMetricService.getMetricsHistory(DAILY_STEPS_METRIC_TYPE, {
        startDate: historyStart,
        endDate: nextDayStart - 1,
      }),
    ]);

    const stepsByDay = new Map<number, { updatedAt: number; value: number }>();
    for (const metric of stepMetrics) {
      const day = localDayStartMs(wallClockDateInTimezone(metric.date, metric.timezone));
      const current = stepsByDay.get(day);
      if (current && current.updatedAt >= metric.updatedAt) {
        continue;
      }

      const decrypted = await metric.getDecrypted();
      stepsByDay.set(day, { updatedAt: metric.updatedAt, value: decrypted.value });
    }

    const weightCache = new Map<number, Promise<number | null>>();
    const bodyMassFor = (log: WorkoutLog): Promise<number | null> | null => {
      const hasActivity = typeof log.activity === 'string' && log.activity.trim().length > 0;
      if (!hasActivity) {
        return null;
      }

      const hasStoredKcal =
        typeof log.caloriesBurned === 'number' &&
        Number.isFinite(log.caloriesBurned) &&
        log.caloriesBurned > 0;
      if (hasStoredKcal || typeof log.completedAt !== 'number') {
        return null;
      }

      let request = weightCache.get(log.completedAt);
      if (!request) {
        request = this.weightAt(log.completedAt).catch(() => null);
        weightCache.set(log.completedAt, request);
      }

      return request;
    };

    const contributions = (
      await Promise.all(
        logs.map(async (log) => {
          if (typeof log.completedAt !== 'number') {
            return null;
          }

          const bodyMassKg = await bodyMassFor(log);
          const contribution = activityLogContribution({
            id: log.id,
            name: log.workoutName,
            startedAt: log.startedAt,
            completedAt: log.completedAt,
            pausedMs: log.pausedMs,
            activity: log.activity,
            effort: log.effort,
            caloriesBurned: log.caloriesBurned,
            caloriesSource: log.caloriesSource,
            caloriesEstimateWeightKg: log.caloriesEstimateWeightKg,
            distanceM: log.distanceM,
            bodyMassKg,
          });
          if (!contribution) {
            return null;
          }

          return {
            contribution,
            day: localDayStartMs(wallClockDateInTimezone(log.startedAt, log.timezone)),
          };
        })
      )
    ).filter(
      (entry): entry is { contribution: ActivityContribution; day: number } => entry !== null
    );

    const byDay = new Map<number, ActivityContribution[]>();
    const orderedContributions = [...contributions].sort(
      (first, second) => first.contribution.startedAt - second.contribution.startedAt
    );
    for (const { contribution, day } of orderedContributions) {
      const list = byDay.get(day) ?? [];
      list.push(contribution);
      byDay.set(day, list);
    }

    const dayTotalsKcal: number[] = [];
    let recordedDays = 0;
    for (let offset = lookbackDays; offset >= 1; offset--) {
      const day = localDayKeyPlusCalendarDays(dayStart, -offset);
      const dayActivity = buildActivityDay({
        contributions: byDay.get(day) ?? [],
        rawSteps: stepsByDay.get(day)?.value ?? null,
        countSteps,
      });
      dayTotalsKcal.push(dayActivity.totalKcal);
      if (dayActivity.hasRecord) {
        recordedDays++;
      }
    }

    const today = buildActivityDay({
      contributions: byDay.get(dayStart) ?? [],
      rawSteps: stepsByDay.get(dayStart)?.value ?? null,
      countSteps,
    });

    return computeActivityTarget({
      base,
      activityLevel: profile.activityLevel,
      today,
      history: { dayTotalsKcal, recordedDays },
      minimumCalories,
      minimumDisabled,
    });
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
