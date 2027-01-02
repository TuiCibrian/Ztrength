import { addWeeks, startOfWeek } from 'date-fns';
import { widgetsDirectory } from 'expo-widgets';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { useThemeContext } from '@/context/ThemeContext';
import { waitForDbReady } from '@/database/dbReady';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { useWeekStart } from '@/hooks/useWeekStart';
import { WaterNotificationService } from '@/services/WaterNotificationService';
import {
  localCalendarDayDate,
  localNextDayStartMsFromDate,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import type { WeekStart } from '@/utils/trainingProfile';
import { widgetEvents } from '@/utils/widgetEvents';

import ActivityHeatmapWidget from './ActivityHeatmapWidget';
import { loadActivityWidgetDays, subscribeToActivityChanges } from './activityWidgetData';
import {
  buildActivityWidgetSnapshot,
  expiredActivityWidgetSnapshot,
} from './activityWidgetSnapshot';
import { copyCameraArtwork } from './cameraArtwork';
import CycleWidget from './CycleWidget';
import { loadCycleWidgetInputs, subscribeToCycleChanges } from './cycleWidgetData';
import {
  buildCycleWidgetSnapshot,
  type CycleWidgetInputs,
  expiredCycleWidgetSnapshot,
} from './cycleWidgetSnapshot';
import LatestRoutinesWidget from './LatestRoutinesWidget';
import NutritionWidget from './NutritionWidget';
import SmartCameraWidget from './SmartCameraWidget';
import WaterWidget from './WaterWidget';
import { loadWaterWidgetInputs, subscribeToWaterChanges } from './waterWidgetData';
import { drainWaterWidgetQueue } from './waterWidgetQueue';
import { buildWaterWidgetSnapshot, rolloverWaterWidgetSnapshot } from './waterWidgetSnapshot';
import WeeklyWorkoutsWidget from './WeeklyWorkoutsWidget';
import { createWidgetRefreshQueue } from './widgetRefreshQueue';
import {
  buildNutritionWidgetSnapshot,
  CAMERA_WIDGET_URL,
  expiredWidgetSnapshot,
  widgetPalette,
} from './widgetSnapshot';
import WorkoutTodayWidget from './WorkoutTodayWidget';
import {
  loadWorkoutWidgetInputs,
  subscribeToWorkoutWidgetChanges,
  UNREADABLE_WORKOUT_WIDGET_INPUTS,
} from './workoutWidgetData';
import {
  buildWorkoutWidgetSnapshots,
  expiredLatestRoutinesWidgetSnapshot,
  expiredWeeklyWorkoutsWidgetSnapshot,
  expiredWorkoutTodayWidgetSnapshot,
  rolloverWeeklyWorkoutsWidgetSnapshot,
  rolloverWorkoutTodayWidgetSnapshot,
  type WeeklyWorkoutsWidgetSnapshot,
  WORKOUT_WIDGET_WEEK_COUNT,
  type WorkoutTodayWidgetSnapshot,
  type WorkoutWidgetInputs,
} from './workoutWidgetsSnapshot';

const UNREADABLE_CYCLE_INPUTS: CycleWidgetInputs = { lockScopes: ['app'], elapsedDay: null };

async function readCycleInputs(): Promise<CycleWidgetInputs> {
  try {
    return await loadCycleWidgetInputs();
  } catch (error) {
    handleError(error, 'widgets.cycle', { showSnackbar: false });
    return UNREADABLE_CYCLE_INPUTS;
  }
}

async function readWorkoutWidgetInputs(date: Date): Promise<WorkoutWidgetInputs> {
  try {
    return await loadWorkoutWidgetInputs(date);
  } catch (error) {
    handleError(error, 'widgets.workouts', { showSnackbar: false });
    return UNREADABLE_WORKOUT_WIDGET_INPUTS;
  }
}

type DailyWidget<T> = {
  updateSnapshot: (props: T) => void;
  updateTimeline: (entries: { date: Date; props: T }[]) => void;
};

/**
 * iOS keeps a timeline, so it also gets the entry that replaces today's figures at midnight;
 * Android has no timeline and is refreshed again by the day change.
 */
function publishDaily<T>(
  widget: DailyWidget<T>,
  date: Date,
  snapshot: T,
  expire: (snapshot: T) => T
) {
  if (Platform.OS === 'ios') {
    widget.updateTimeline([
      { date, props: snapshot },
      { date: new Date(localNextDayStartMsFromDate(date)), props: expire(snapshot) },
    ]);
  } else {
    widget.updateSnapshot(snapshot);
  }
}

function publishWorkoutToday(
  widget: DailyWidget<WorkoutTodayWidgetSnapshot>,
  date: Date,
  snapshot: WorkoutTodayWidgetSnapshot,
  expire: (snapshot: WorkoutTodayWidgetSnapshot) => WorkoutTodayWidgetSnapshot
) {
  if (Platform.OS !== 'ios') {
    widget.updateSnapshot(snapshot);
    return;
  }

  const entries: { date: Date; props: WorkoutTodayWidgetSnapshot }[] = [{ date, props: snapshot }];
  let current = snapshot;
  const days = [...(snapshot.days ?? [])].sort((left, right) =>
    left.dayKey.localeCompare(right.dayKey)
  );
  for (const day of days) {
    const dayDate = localCalendarDayDate(parseLocalCalendarDate(day.dayKey));
    if (Number.isNaN(dayDate.getTime()) || dayDate.getTime() <= date.getTime()) {
      continue;
    }

    const next = rolloverWorkoutTodayWidgetSnapshot(current, dayDate);
    if (next === current) {
      continue;
    }

    entries.push({ date: dayDate, props: next });
    current = next;
  }

  const lastDate = entries[entries.length - 1].date;
  entries.push({ date: new Date(localNextDayStartMsFromDate(lastDate)), props: expire(current) });
  widget.updateTimeline(entries);
}

function publishWeeklyWorkouts(
  widget: DailyWidget<WeeklyWorkoutsWidgetSnapshot>,
  date: Date,
  snapshot: WeeklyWorkoutsWidgetSnapshot,
  weekStartsOn: WeekStart,
  expire: (snapshot: WeeklyWorkoutsWidgetSnapshot) => WeeklyWorkoutsWidgetSnapshot
) {
  if (Platform.OS !== 'ios') {
    widget.updateSnapshot(snapshot);
    return;
  }

  if (snapshot.state !== 'ready') {
    publishDaily(widget, date, snapshot, expire);
    return;
  }

  const entries: { date: Date; props: WeeklyWorkoutsWidgetSnapshot }[] = [
    { date, props: snapshot },
  ];
  let current = snapshot;
  const firstWeekStart = startOfWeek(date, { weekStartsOn });
  for (let step = 1; step <= WORKOUT_WIDGET_WEEK_COUNT; step += 1) {
    const weekDate = addWeeks(firstWeekStart, step);
    const next = rolloverWeeklyWorkoutsWidgetSnapshot(current, weekDate);
    if (next === current) {
      continue;
    }

    entries.push({ date: weekDate, props: next });
    current = next;
  }

  widget.updateTimeline(entries);
}

function publishWater(
  widget: DailyWidget<ReturnType<typeof buildWaterWidgetSnapshot>>,
  date: Date,
  snapshot: ReturnType<typeof buildWaterWidgetSnapshot>
) {
  if (Platform.OS !== 'ios') {
    widget.updateSnapshot(snapshot);
    return;
  }

  const nextDay = new Date(localNextDayStartMsFromDate(date));
  widget.updateTimeline([
    { date, props: snapshot },
    { date: nextDay, props: rolloverWaterWidgetSnapshot(snapshot, nextDay) },
  ]);
}

let cameraImage: Promise<string> | undefined;

function sharedCameraImage(): Promise<string> {
  cameraImage ??= (
    widgetsDirectory ? copyCameraArtwork(widgetsDirectory) : Promise.resolve('')
  ).catch((error) => {
    cameraImage = undefined;
    handleError(error, 'widgets.cameraArtwork', { showSnackbar: false });
    return '';
  });

  return cameraImage;
}

export function WidgetSync() {
  const { theme } = useThemeContext();
  const { isLoading, appLockScopes, energyUnit, units } = useSettings();
  const { i18n, t } = useTranslation();
  const today = useLocalToday();
  const weekStart = useWeekStart();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const palette = widgetPalette(theme.colors, theme.skin);
    const report = (error: unknown) => {
      handleError(error, 'widgets.refresh', { showSnackbar: false });
    };

    const nutritionQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        const [nutrients, goal] = await Promise.all([
          NutritionService.getDailyNutrients(date),
          NutritionGoalService.getGoalForDate(date),
        ]);
        const resolved = goal
          ? ((await NutritionTargetService.resolveForDay(goal, date)) ?? goal)
          : null;

        return {
          date,
          snapshot: buildNutritionWidgetSnapshot({
            date,
            nutrients,
            goal: resolved,
            palette,
            locale,
            translate: (key) => t(key),
            energyUnit,
          }),
        };
      },
      ({ date, snapshot }) => publishDaily(NutritionWidget, date, snapshot, expiredWidgetSnapshot),
      report
    );

    const cycleQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        return {
          date: new Date(),
          snapshot: buildCycleWidgetSnapshot({
            inputs: await readCycleInputs(),
            palette,
            locale,
            translate: (key) => t(key),
          }),
        };
      },
      ({ date, snapshot }) => publishDaily(CycleWidget, date, snapshot, expiredCycleWidgetSnapshot),
      report
    );

    const activityQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        return {
          date,
          snapshot: buildActivityWidgetSnapshot({
            date,
            days: await loadActivityWidgetDays(date),
            palette,
            translate: t,
          }),
        };
      },
      ({ date, snapshot }) =>
        publishDaily(ActivityHeatmapWidget, date, snapshot, expiredActivityWidgetSnapshot),
      report
    );

    const waterQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        await drainWaterWidgetQueue(widgetsDirectory);
        try {
          await WaterNotificationService.scheduleWaterReminders();
        } catch (error) {
          report(error);
        }

        const date = new Date();
        return {
          date,
          snapshot: buildWaterWidgetSnapshot({
            date,
            ...(await loadWaterWidgetInputs(date)),
            units,
            palette,
            locale,
            translate: t,
          }),
        };
      },
      ({ date, snapshot }) => publishWater(WaterWidget, date, snapshot),
      report
    );

    const workoutQueue = createWidgetRefreshQueue(
      async () => {
        await waitForDbReady();
        const date = new Date();
        const inputs = await readWorkoutWidgetInputs(date);
        return {
          date,
          ...buildWorkoutWidgetSnapshots({
            date,
            inputs,
            palette,
            weekStartsOn: weekStart,
            translate: t,
          }),
        };
      },
      ({ date, today: todaySnapshot, week, routines }) => {
        publishWorkoutToday(
          WorkoutTodayWidget,
          date,
          todaySnapshot,
          expiredWorkoutTodayWidgetSnapshot
        );
        publishWeeklyWorkouts(
          WeeklyWorkoutsWidget,
          date,
          week,
          weekStart,
          expiredWeeklyWorkoutsWidgetSnapshot
        );
        publishDaily(LatestRoutinesWidget, date, routines, expiredLatestRoutinesWidgetSnapshot);
      },
      report
    );

    const cameraQueue = createWidgetRefreshQueue(
      sharedCameraImage,
      (imageUri) =>
        SmartCameraWidget.updateSnapshot({
          label: t('widgets.smartCamera'),
          palette,
          imageUri,
          url: CAMERA_WIDGET_URL,
        }),
      report
    );

    const queues = [
      nutritionQueue,
      cycleQueue,
      activityQueue,
      waterQueue,
      workoutQueue,
      cameraQueue,
    ];
    const refresh = () => {
      queues.forEach((queue) => void queue.refresh());
    };

    const dispose = () => {
      queues.forEach((queue) => queue.dispose());
    };

    const unsubscribe = widgetEvents.onNutritionWidgetUpdate(() => {
      void nutritionQueue.refresh();
    });
    const unsubscribeCycle = subscribeToCycleChanges(() => {
      void cycleQueue.refresh();
    });
    const unsubscribeActivity = subscribeToActivityChanges(() => {
      void activityQueue.refresh();
    });
    const unsubscribeWater = subscribeToWaterChanges(() => {
      void waterQueue.refresh();
    });
    const unsubscribeWorkout = subscribeToWorkoutWidgetChanges(() => {
      void workoutQueue.refresh();
    });
    const unsubscribeReset = widgetEvents.onReset(() => queues.forEach((queue) => queue.reset()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    refresh();

    return () => {
      dispose();
      unsubscribe();
      unsubscribeCycle();
      unsubscribeActivity();
      unsubscribeWater();
      unsubscribeWorkout();
      unsubscribeReset();
      subscription.remove();
    };
  }, [isLoading, locale, t, theme, today, weekStart, appLockScopes, energyUnit, units]);

  return null;
}
