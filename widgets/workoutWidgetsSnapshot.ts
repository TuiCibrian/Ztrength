import { differenceInCalendarDays, startOfWeek, subWeeks } from 'date-fns';

import type { AppLockScope } from '@/constants/settings';
import {
  formatLocalCalendarDayIso,
  localDayStartMs,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import {
  type ConsistencyGoalPeriod,
  goalSessionsForWeek,
  type TrainingEntry,
  type WeekStart,
  weekStreak,
} from '@/utils/trainingProfile';
import type { Translate } from '@/utils/translate';
import { workoutWidgetsMayShow } from '@/utils/widgetWorkoutStart';

import { INITIAL_WIDGET_PALETTE, type WidgetPalette } from './widgetSnapshot';

export type WorkoutTodayWidgetState = 'ready' | 'empty' | 'private' | 'stale' | 'expired';

export type WeeklyWorkoutsWidgetState = 'ready' | 'private' | 'stale' | 'expired';

export type LatestRoutinesWidgetState = 'ready' | 'empty' | 'private' | 'stale';

export type WorkoutTodayWidgetInputs = {
  templateId: string;
  planId: string;
  name: string;
};

export type WorkoutTodayWidgetForecastInput = {
  dayKey: string;
  templateId: string;
  planId: string;
  name: string;
};

export type WorkoutTodayWidgetForecastDay = WorkoutTodayWidgetForecastInput & {
  url: string;
};

export type WeeklyWorkoutsWidgetInputs = {
  entries: TrainingEntry[];
  consistencyGoals: ConsistencyGoalPeriod[];
};

export type LatestRoutinesWidgetInputs = {
  templateId: string;
  name: string;
};

export type WorkoutWidgetInputs = {
  lockScopes: readonly AppLockScope[];
  today: WorkoutTodayWidgetInputs | null;
  forecast: WorkoutTodayWidgetForecastInput[];
  week: WeeklyWorkoutsWidgetInputs | null;
  routines: LatestRoutinesWidgetInputs[] | null;
};

export type WorkoutTodayWidgetSnapshot = {
  state: WorkoutTodayWidgetState;
  title: string;
  workoutName: string;
  templateId: string;
  planId: string;
  startLabel: string;
  emptyLabel: string;
  privateLabel: string;
  refreshMessage: string;
  dayChangedMessage: string;
  dayKey: string;
  days: WorkoutTodayWidgetForecastDay[];
  palette: WidgetPalette;
  url: string;
};

export type WeeklyWorkoutsWidgetWeek = {
  weekStart: number;
  count: number;
  fraction: number;
};

export type WeeklyWorkoutsWidgetSnapshot = {
  state: WeeklyWorkoutsWidgetState;
  title: string;
  streakLabel: string;
  streakZeroLabel: string;
  weekStartsOn: WeekStart;
  weeks: WeeklyWorkoutsWidgetWeek[];
  privateLabel: string;
  refreshMessage: string;
  dayChangedMessage: string;
  dayKey: string;
  palette: WidgetPalette;
  url: string;
};

export type LatestRoutinesWidgetRoutine = {
  templateId: string;
  name: string;
};

export type LatestRoutinesWidgetSnapshot = {
  state: LatestRoutinesWidgetState;
  title: string;
  routines: LatestRoutinesWidgetRoutine[];
  emptyLabel: string;
  privateLabel: string;
  refreshMessage: string;
  palette: WidgetPalette;
  url: string;
};

export const WORKOUT_TODAY_WIDGET_URL = 'com.ztrength.app://?action=open-workouts';
export const WEEKLY_WORKOUTS_WIDGET_URL = 'com.ztrength.app://?action=open-calendar';
export const LATEST_ROUTINES_WIDGET_URL = 'com.ztrength.app://?action=open-workouts';

export const WORKOUT_WIDGET_WEEK_COUNT = 8;
export const WORKOUT_WIDGET_ROUTINE_COUNT = 3;
export const WORKOUT_WIDGET_FORECAST_DAYS = 7;

export function buildWidgetStartWorkoutUrl(templateId: string, planId?: string): string {
  const query = ['action=start-workout', `templateId=${encodeURIComponent(templateId)}`];
  if (planId) {
    query.push(`planId=${encodeURIComponent(planId)}`);
  }

  return `com.ztrength.app://?${query.join('&')}`;
}

export const INITIAL_WORKOUT_TODAY_SNAPSHOT: WorkoutTodayWidgetSnapshot = {
  state: 'stale',
  title: 'Ztrength',
  workoutName: '',
  templateId: '',
  planId: '',
  startLabel: 'Start',
  emptyLabel: 'Nothing planned today',
  privateLabel: 'Tap to open',
  refreshMessage: 'Open Ztrength to refresh',
  dayChangedMessage: 'New day. Open Ztrength to update.',
  dayKey: '',
  days: [],
  palette: INITIAL_WIDGET_PALETTE,
  url: WORKOUT_TODAY_WIDGET_URL,
};

export const INITIAL_WEEKLY_WORKOUTS_SNAPSHOT: WeeklyWorkoutsWidgetSnapshot = {
  state: 'stale',
  title: 'Ztrength',
  streakLabel: '',
  streakZeroLabel: '',
  weekStartsOn: 1,
  weeks: [],
  privateLabel: 'Tap to open',
  refreshMessage: 'Open Ztrength to refresh',
  dayChangedMessage: 'New day. Open Ztrength to update.',
  dayKey: '',
  palette: INITIAL_WIDGET_PALETTE,
  url: WEEKLY_WORKOUTS_WIDGET_URL,
};

export const INITIAL_LATEST_ROUTINES_SNAPSHOT: LatestRoutinesWidgetSnapshot = {
  state: 'stale',
  title: 'Ztrength',
  routines: [],
  emptyLabel: 'No routines yet',
  privateLabel: 'Tap to open',
  refreshMessage: 'Open Ztrength to refresh',
  palette: INITIAL_WIDGET_PALETTE,
  url: LATEST_ROUTINES_WIDGET_URL,
};

function clampFraction(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function weeklyLabels(translate: Translate) {
  return {
    privateLabel: translate('widgets.tapToOpen'),
    refreshMessage: translate('widgets.refresh'),
    dayChangedMessage: translate('widgets.dayChanged'),
  };
}

function buildForecastDays(
  forecast: readonly WorkoutTodayWidgetForecastInput[],
  dayKey: string
): WorkoutTodayWidgetForecastDay[] {
  return forecast
    .filter((day) => day.dayKey && day.dayKey > dayKey)
    .slice()
    .sort((left, right) => left.dayKey.localeCompare(right.dayKey))
    .slice(0, WORKOUT_WIDGET_FORECAST_DAYS)
    .map((day) => {
      const templateId = day.templateId ?? '';
      const planId = day.planId ?? '';
      return {
        dayKey: day.dayKey,
        templateId,
        planId,
        name: day.name ?? '',
        url: templateId
          ? buildWidgetStartWorkoutUrl(templateId, planId || undefined)
          : WORKOUT_TODAY_WIDGET_URL,
      };
    });
}

export function buildWorkoutTodayWidgetSnapshot({
  date,
  inputs,
  palette,
  translate,
}: {
  date: Date;
  inputs: WorkoutWidgetInputs;
  palette: WidgetPalette;
  translate: Translate;
}): WorkoutTodayWidgetSnapshot {
  const labels = {
    ...weeklyLabels(translate),
    startLabel: translate('startWorkout.start'),
    emptyLabel: translate('widgets.workouts.today.empty'),
  };
  const dayKey = formatLocalCalendarDayIso(date);

  if (!workoutWidgetsMayShow(inputs.lockScopes)) {
    return {
      state: 'private',
      title: 'Ztrength',
      workoutName: '',
      templateId: '',
      planId: '',
      startLabel: '',
      emptyLabel: labels.emptyLabel,
      privateLabel: labels.privateLabel,
      refreshMessage: labels.refreshMessage,
      dayChangedMessage: labels.dayChangedMessage,
      dayKey: '',
      days: [],
      palette,
      url: WORKOUT_TODAY_WIDGET_URL,
    };
  }

  const title = translate('widgets.workouts.today.title');
  const days = buildForecastDays(inputs.forecast ?? [], dayKey);
  const today = inputs.today;
  if (!today || !today.templateId) {
    return {
      state: 'empty',
      title,
      workoutName: '',
      templateId: '',
      planId: '',
      startLabel: labels.startLabel,
      emptyLabel: labels.emptyLabel,
      privateLabel: labels.privateLabel,
      refreshMessage: labels.refreshMessage,
      dayChangedMessage: labels.dayChangedMessage,
      dayKey,
      days,
      palette,
      url: WORKOUT_TODAY_WIDGET_URL,
    };
  }

  return {
    state: 'ready',
    title,
    workoutName: today.name,
    templateId: today.templateId,
    planId: today.planId,
    startLabel: labels.startLabel,
    emptyLabel: labels.emptyLabel,
    privateLabel: labels.privateLabel,
    refreshMessage: labels.refreshMessage,
    dayChangedMessage: labels.dayChangedMessage,
    dayKey,
    days,
    palette,
    url: buildWidgetStartWorkoutUrl(today.templateId, today.planId || undefined),
  };
}

export function buildWeeklyWorkoutsWidgetSnapshot({
  date,
  inputs,
  palette,
  weekStartsOn,
  translate,
}: {
  date: Date;
  inputs: WorkoutWidgetInputs;
  palette: WidgetPalette;
  weekStartsOn: WeekStart;
  translate: Translate;
}): WeeklyWorkoutsWidgetSnapshot {
  const labels = weeklyLabels(translate);

  if (!workoutWidgetsMayShow(inputs.lockScopes)) {
    return {
      state: 'private',
      title: 'Ztrength',
      streakLabel: '',
      streakZeroLabel: '',
      weekStartsOn,
      weeks: [],
      privateLabel: labels.privateLabel,
      refreshMessage: labels.refreshMessage,
      dayChangedMessage: labels.dayChangedMessage,
      dayKey: '',
      palette,
      url: WEEKLY_WORKOUTS_WIDGET_URL,
    };
  }

  const entries = inputs.week?.entries ?? [];
  const consistencyGoals = inputs.week?.consistencyGoals ?? [];
  const today = localDayStartMs(date);
  const streak = weekStreak(entries, today, weekStartsOn, { consistencyGoals });
  const counts = new Map<number, number>();
  for (const entry of entries) {
    const weekStart = startOfWeek(entry.day, { weekStartsOn }).getTime();
    counts.set(weekStart, (counts.get(weekStart) ?? 0) + 1);
  }

  const currentWeek = startOfWeek(date, { weekStartsOn });
  const weeks = Array.from({ length: WORKOUT_WIDGET_WEEK_COUNT }, (_, index) => {
    const weekStart = startOfWeek(subWeeks(currentWeek, WORKOUT_WIDGET_WEEK_COUNT - 1 - index), {
      weekStartsOn,
    }).getTime();
    const count = counts.get(weekStart) ?? 0;
    const goal = goalSessionsForWeek(weekStart, weekStartsOn, { consistencyGoals });
    return {
      weekStart,
      count,
      fraction: goal > 0 ? clampFraction(count / goal) : 0,
    };
  });

  return {
    state: 'ready',
    title: translate('widgets.workouts.week.title'),
    streakLabel: translate('profileHome.calendarStreakWeeks', { count: streak }),
    streakZeroLabel: translate('profileHome.calendarStreakWeeks', { count: 0 }),
    weekStartsOn,
    weeks,
    privateLabel: labels.privateLabel,
    refreshMessage: labels.refreshMessage,
    dayChangedMessage: labels.dayChangedMessage,
    dayKey: formatLocalCalendarDayIso(date),
    palette,
    url: WEEKLY_WORKOUTS_WIDGET_URL,
  };
}

export function buildLatestRoutinesWidgetSnapshot({
  inputs,
  palette,
  translate,
}: {
  inputs: WorkoutWidgetInputs;
  palette: WidgetPalette;
  translate: Translate;
}): LatestRoutinesWidgetSnapshot {
  const labels = {
    privateLabel: translate('widgets.tapToOpen'),
    refreshMessage: translate('widgets.refresh'),
    emptyLabel: translate('widgets.workouts.routines.empty'),
  };

  if (!workoutWidgetsMayShow(inputs.lockScopes)) {
    return {
      state: 'private',
      title: 'Ztrength',
      routines: [],
      emptyLabel: labels.emptyLabel,
      privateLabel: labels.privateLabel,
      refreshMessage: labels.refreshMessage,
      palette,
      url: LATEST_ROUTINES_WIDGET_URL,
    };
  }

  const title = translate('widgets.workouts.routines.title');
  const routines = (inputs.routines ?? [])
    .filter((routine) => routine.templateId)
    .slice(0, WORKOUT_WIDGET_ROUTINE_COUNT)
    .map((routine) => ({ templateId: routine.templateId, name: routine.name }));

  if (routines.length === 0) {
    return {
      state: 'empty',
      title,
      routines: [],
      emptyLabel: labels.emptyLabel,
      privateLabel: labels.privateLabel,
      refreshMessage: labels.refreshMessage,
      palette,
      url: LATEST_ROUTINES_WIDGET_URL,
    };
  }

  return {
    state: 'ready',
    title,
    routines,
    emptyLabel: labels.emptyLabel,
    privateLabel: labels.privateLabel,
    refreshMessage: labels.refreshMessage,
    palette,
    url: LATEST_ROUTINES_WIDGET_URL,
  };
}

export function buildWorkoutWidgetSnapshots({
  date,
  inputs,
  palette,
  weekStartsOn,
  translate,
}: {
  date: Date;
  inputs: WorkoutWidgetInputs;
  palette: WidgetPalette;
  weekStartsOn: WeekStart;
  translate: Translate;
}) {
  return {
    today: buildWorkoutTodayWidgetSnapshot({ date, inputs, palette, translate }),
    week: buildWeeklyWorkoutsWidgetSnapshot({
      date,
      inputs,
      palette,
      weekStartsOn,
      translate,
    }),
    routines: buildLatestRoutinesWidgetSnapshot({ inputs, palette, translate }),
  };
}

export function expiredWorkoutTodayWidgetSnapshot(
  snapshot: WorkoutTodayWidgetSnapshot
): WorkoutTodayWidgetSnapshot {
  if (snapshot.state !== 'ready' && snapshot.state !== 'empty') {
    return snapshot;
  }

  return {
    ...snapshot,
    state: 'expired',
    workoutName: '',
    templateId: '',
    planId: '',
    dayKey: '',
    days: [],
    url: WORKOUT_TODAY_WIDGET_URL,
  };
}

export function rolloverWorkoutTodayWidgetSnapshot(
  snapshot: WorkoutTodayWidgetSnapshot,
  date: Date
): WorkoutTodayWidgetSnapshot {
  if (snapshot.state !== 'ready' && snapshot.state !== 'empty') {
    return snapshot;
  }

  if (!snapshot.dayKey) {
    return snapshot;
  }

  const todayKey = formatLocalCalendarDayIso(date);
  if (snapshot.dayKey === todayKey) {
    return snapshot;
  }

  const days = snapshot.days ?? [];
  const index = todayKey > snapshot.dayKey ? days.findIndex((day) => day.dayKey === todayKey) : -1;
  if (index < 0) {
    return expiredWorkoutTodayWidgetSnapshot(snapshot);
  }

  const entry = days[index];
  const remaining = days.slice(index + 1);
  if (!entry.templateId) {
    return {
      ...snapshot,
      state: 'empty',
      workoutName: '',
      templateId: '',
      planId: '',
      dayKey: todayKey,
      days: remaining,
      url: WORKOUT_TODAY_WIDGET_URL,
    };
  }

  return {
    ...snapshot,
    state: 'ready',
    workoutName: entry.name,
    templateId: entry.templateId,
    planId: entry.planId,
    dayKey: todayKey,
    days: remaining,
    url: entry.url || buildWidgetStartWorkoutUrl(entry.templateId, entry.planId || undefined),
  };
}

export function rolloverWeeklyWorkoutsWidgetSnapshot(
  snapshot: WeeklyWorkoutsWidgetSnapshot,
  date: Date
): WeeklyWorkoutsWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  if (!snapshot.dayKey) {
    return snapshot;
  }

  const todayKey = formatLocalCalendarDayIso(date);
  if (snapshot.dayKey === todayKey) {
    return snapshot;
  }

  const snapshotDate = parseLocalCalendarDate(snapshot.dayKey);
  if (Number.isNaN(snapshotDate.getTime())) {
    return snapshot;
  }

  const weekStartsOn = snapshot.weekStartsOn ?? 1;
  const oldWeekStart = startOfWeek(snapshotDate, { weekStartsOn });
  const newWeekStart = startOfWeek(date, { weekStartsOn });
  const days = differenceInCalendarDays(newWeekStart, oldWeekStart);
  if (days <= 0) {
    return snapshot;
  }

  const weeksElapsed = Math.floor(days / 7);
  if (weeksElapsed <= 0) {
    return snapshot;
  }

  const oldWeeks = snapshot.weeks ?? [];
  const oldLast = oldWeeks[oldWeeks.length - 1];
  const keepStreak = weeksElapsed === 1 && !!oldLast && oldLast.fraction >= 1;
  const kept = oldWeeks.slice(Math.min(weeksElapsed, oldWeeks.length));
  const weeks = [...kept];
  const missing = WORKOUT_WIDGET_WEEK_COUNT - kept.length;
  for (let index = missing - 1; index >= 0; index -= 1) {
    weeks.push({
      weekStart: subWeeks(newWeekStart, index).getTime(),
      count: 0,
      fraction: 0,
    });
  }

  return {
    ...snapshot,
    weeks,
    dayKey: todayKey,
    streakLabel: keepStreak
      ? snapshot.streakLabel
      : snapshot.streakZeroLabel || snapshot.streakLabel,
  };
}

export function expiredWeeklyWorkoutsWidgetSnapshot(
  snapshot: WeeklyWorkoutsWidgetSnapshot
): WeeklyWorkoutsWidgetSnapshot {
  if (snapshot.state !== 'ready') {
    return snapshot;
  }

  return {
    ...snapshot,
    state: 'expired',
    streakLabel: '',
    weeks: [],
    dayKey: '',
  };
}

export function expiredLatestRoutinesWidgetSnapshot(
  snapshot: LatestRoutinesWidgetSnapshot
): LatestRoutinesWidgetSnapshot {
  return snapshot;
}
