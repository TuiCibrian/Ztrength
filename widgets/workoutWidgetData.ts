import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { AppLockScope } from '@/constants/settings';
import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import {
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  localDayStartMs,
  localNextDayStartMsFromDate,
} from '@/utils/calendarDate';
import type { TrainingEntry } from '@/utils/trainingProfile';
import { isStrengthWorkout, workoutDay } from '@/utils/trainingStats/day';
import { jsDayToWeekdayIndex } from '@/utils/weekdays';
import { workoutWidgetsMayShow } from '@/utils/widgetWorkoutStart';

import {
  WORKOUT_WIDGET_FORECAST_DAYS,
  WORKOUT_WIDGET_ROUTINE_COUNT,
  type WorkoutTodayWidgetForecastInput,
  type WorkoutWidgetInputs,
} from './workoutWidgetsSnapshot';

export type {
  LatestRoutinesWidgetInputs,
  WeeklyWorkoutsWidgetInputs,
  WorkoutTodayWidgetForecastInput,
  WorkoutTodayWidgetInputs,
  WorkoutWidgetInputs,
} from './workoutWidgetsSnapshot';

const WORKOUT_WIDGET_TABLES = [
  'workout_logs',
  'workout_templates',
  'workout_plans',
  'workout_plan_templates',
  'schedules',
  'exercise_goals',
  'settings',
];

export const UNREADABLE_WORKOUT_WIDGET_INPUTS: WorkoutWidgetInputs = {
  lockScopes: ['app'],
  today: null,
  forecast: [],
  week: null,
  routines: null,
};

function isCompletedStrengthLog(log: WorkoutLog): boolean {
  return isStrengthWorkout({
    completedAt: log.completedAt ?? null,
    type: log.type ?? null,
    activity: log.activity ?? null,
  });
}

export async function loadWorkoutWidgetInputs(now: Date): Promise<WorkoutWidgetInputs> {
  const lockScopes: readonly AppLockScope[] = await SettingsService.get(SETTINGS.appLockScopes);
  if (!workoutWidgetsMayShow(lockScopes)) {
    return { lockScopes, today: null, forecast: [], week: null, routines: null };
  }

  const [resolvedSchedules, activeTemplates, completedLogs, consistencyGoals] = await Promise.all([
    WorkoutPlanRepository.getResolvedSchedules(),
    database
      .get<WorkoutTemplate>('workout_templates')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_archived', false))
      .fetch(),
    database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('completed_at', Q.desc)
      )
      .fetch(),
    ExerciseGoalService.getConsistencyGoals(),
  ]);

  const liveTemplates = activeTemplates.filter(
    (template) => !template.deletedAt && !template.isArchived
  );
  const templateById = new Map(liveTemplates.map((template) => [template.id, template]));
  const todayStart = localDayStartMs(now);
  const todayWeekday = jsDayToWeekdayIndex(now.getDay());
  const scheduledToday = resolvedSchedules.filter(
    (schedule) => schedule.dayIndex === todayWeekday && templateById.has(schedule.templateId)
  );

  let today: WorkoutWidgetInputs['today'] = null;
  if (scheduledToday.length > 0) {
    const doneToday = new Set(
      completedLogs
        .filter((log) => (log.completedAt ?? 0) >= todayStart)
        .map((log) => log.templateId)
        .filter((templateId): templateId is string => Boolean(templateId))
    );
    const primary = scheduledToday.find((schedule) => !doneToday.has(schedule.templateId));
    const template = primary ? templateById.get(primary.templateId) : undefined;
    if (primary && template) {
      today = {
        templateId: template.id,
        planId: primary.planId ?? '',
        name: template.name,
      };
    }
  } else {
    const upcoming = await WorkoutTodayRepository.upcoming(now);
    const primary = upcoming.find((row) => !row.completedToday);
    if (primary) {
      today = {
        templateId: primary.template.id,
        planId: primary.planId ?? '',
        name: primary.template.name,
      };
    }
  }

  const forecast: WorkoutTodayWidgetForecastInput[] = [];
  for (let offset = 1; offset <= WORKOUT_WIDGET_FORECAST_DAYS; offset += 1) {
    const dayDate = localCalendarDayPlusDays(now, offset);
    const dayKey = formatLocalCalendarDayIso(dayDate);
    const dayStart = localDayStartMs(dayDate);
    const dayEnd = localNextDayStartMsFromDate(dayDate);
    const weekday = jsDayToWeekdayIndex(dayDate.getDay());
    const scheduled = resolvedSchedules.filter(
      (schedule) => schedule.dayIndex === weekday && templateById.has(schedule.templateId)
    );
    let pick: { templateId: string; planId: string; name: string } | null = null;
    if (scheduled.length > 0) {
      const doneThatDay = new Set(
        completedLogs
          .filter((log) => {
            const completedAt = log.completedAt ?? 0;
            return completedAt >= dayStart && completedAt < dayEnd;
          })
          .map((log) => log.templateId)
          .filter((templateId): templateId is string => Boolean(templateId))
      );
      const primary = scheduled.find((schedule) => !doneThatDay.has(schedule.templateId));
      const template = primary ? templateById.get(primary.templateId) : undefined;
      if (primary && template) {
        pick = {
          templateId: template.id,
          planId: primary.planId ?? '',
          name: template.name,
        };
      }
    } else {
      const upcoming = await WorkoutTodayRepository.upcoming(dayDate);
      const primary = upcoming.find((row) => !row.completedToday);
      if (primary) {
        pick = {
          templateId: primary.template.id,
          planId: primary.planId ?? '',
          name: primary.template.name,
        };
      }
    }

    forecast.push(pick ? { dayKey, ...pick } : { dayKey, templateId: '', planId: '', name: '' });
  }

  const entries: TrainingEntry[] = [];
  const lastCompletedByTemplate = new Map<string, number>();
  for (const log of completedLogs) {
    if (!isCompletedStrengthLog(log)) {
      continue;
    }

    entries.push({
      id: log.id,
      day: workoutDay({ startedAt: log.startedAt, timezone: log.timezone ?? null }),
      durationMinutes: 0,
      volumeKg: 0,
    });

    if (log.templateId && log.completedAt != null) {
      const previous = lastCompletedByTemplate.get(log.templateId);
      if (previous === undefined || log.completedAt > previous) {
        lastCompletedByTemplate.set(log.templateId, log.completedAt);
      }
    }
  }

  const routines = liveTemplates
    .slice()
    .sort((left, right) => {
      const leftCompleted = lastCompletedByTemplate.get(left.id) ?? -1;
      const rightCompleted = lastCompletedByTemplate.get(right.id) ?? -1;
      if (leftCompleted !== rightCompleted) {
        return rightCompleted - leftCompleted;
      }

      return right.createdAt - left.createdAt;
    })
    .slice(0, WORKOUT_WIDGET_ROUTINE_COUNT)
    .map((template) => ({ templateId: template.id, name: template.name }));

  return {
    lockScopes,
    today,
    forecast,
    week: { entries, consistencyGoals },
    routines,
  };
}

export function subscribeToWorkoutWidgetChanges(listener: () => void): () => void {
  const subscription = database
    .withChangesForTables([...WORKOUT_WIDGET_TABLES])
    .subscribe(listener);

  return () => subscription.unsubscribe();
}
