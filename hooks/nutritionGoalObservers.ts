import { Q } from '@nozbe/watermelondb';

import {
  ACTIVITY_TARGET_SETTING_TYPE,
  ACTIVITY_TARGET_STEPS_SETTING_TYPE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  INTUITIVE_EATING_MODE_SETTING_TYPE,
  TRAINING_CARB_DAYS_SETTING_TYPE,
  WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
  WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database';
import { activityTargetRules } from '@/utils/activityTarget';
import {
  localDayClosedRangeMaxMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
  localNextDayStartMsFromDate,
  TIMEZONE_QUERY_BUFFER_MS,
} from '@/utils/calendarDate';
import { HISTORICAL_NUTRITION_LOOKBACK_DAYS } from '@/utils/historicalNutritionParams';

export type Unsubscribe = () => void;

function latestMetricQuery(type: string, asOfMetricMaxMs: number) {
  return database
    .get('user_metrics')
    .query(
      Q.where('type', type),
      Q.where('date', Q.lte(asOfMetricMaxMs)),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('date', Q.desc),
      Q.sortBy('updated_at', Q.desc),
      Q.take(1)
    );
}

export function subscribeToDynamicTargetInputs(asOfDay: Date, onChange: () => void): Unsubscribe {
  const asOfDayMs = localDayStartMs(asOfDay);
  const asOfMetricMaxMs = localDayClosedRangeMaxMs(asOfDay);
  const historyStartMs = localDayKeyPlusCalendarDays(
    asOfDayMs,
    -HISTORICAL_NUTRITION_LOOKBACK_DAYS
  );

  const queries = [
    latestMetricQuery('height', asOfMetricMaxMs),
    latestMetricQuery('weight', asOfMetricMaxMs),
    latestMetricQuery('body_fat', asOfMetricMaxMs),
    database
      .get('user_metrics')
      .query(
        Q.where('type', Q.oneOf(['weight', 'body_fat'])),
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfMetricMaxMs)),
        Q.where('deleted_at', Q.eq(null))
      ),
    database
      .get('nutrition_logs')
      .query(
        Q.where('date', Q.gte(historyStartMs)),
        Q.where('date', Q.lte(asOfDayMs)),
        Q.where('deleted_at', Q.eq(null))
      ),
  ];

  const subscriptions = queries.map((query) => query.observe().subscribe({ next: onChange }));

  return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
}

export function subscribeToTargetPeriods(onChange: () => void): Unsubscribe {
  const subscription = database
    .get('nutrition_target_periods')
    .query(Q.where('deleted_at', Q.eq(null)))
    .observeWithColumns([
      'effective_from',
      'effective_until',
      'total_calories',
      'protein',
      'carbs',
      'fats',
      'fiber',
    ])
    .subscribe({ next: onChange });

  return () => subscription.unsubscribe();
}

export function subscribeToTrainingDayInputs(onChange: () => void): Unsubscribe {
  const subscription = database
    .get('settings')
    .query(
      Q.where(
        'type',
        Q.oneOf([
          TRAINING_CARB_DAYS_SETTING_TYPE,
          DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
          ACTIVITY_TARGET_SETTING_TYPE,
          ACTIVITY_TARGET_STEPS_SETTING_TYPE,
          INTUITIVE_EATING_MODE_SETTING_TYPE,
          WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
          WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
        ])
      ),
      Q.where('deleted_at', Q.eq(null))
    )
    .observeWithColumns(['value'])
    .subscribe({ next: onChange });

  return () => subscription.unsubscribe();
}

export function subscribeToActivityTargetInputs(asOfDay: Date, onChange: () => void): Unsubscribe {
  const asOfDayMs = localDayStartMs(asOfDay);
  const nextDayStart = localNextDayStartMsFromDate(asOfDay);
  const historyStartMs = localDayKeyPlusCalendarDays(asOfDayMs, -activityTargetRules.lookbackDays);
  const weightMaxDateMs = nextDayStart + TIMEZONE_QUERY_BUFFER_MS;

  const workoutLogsQuery = database
    .get('workout_logs')
    .query(
      Q.where('completed_at', Q.notEq(null)),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('started_at', Q.gte(historyStartMs - TIMEZONE_QUERY_BUFFER_MS)),
      Q.where('started_at', Q.lt(nextDayStart + TIMEZONE_QUERY_BUFFER_MS))
    );
  const stepsQuery = database
    .get('user_metrics')
    .query(
      Q.where('type', 'daily_steps'),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.gte(historyStartMs - TIMEZONE_QUERY_BUFFER_MS)),
      Q.where('date', Q.lt(nextDayStart + TIMEZONE_QUERY_BUFFER_MS))
    );
  const weightQuery = database
    .get('user_metrics')
    .query(
      Q.where('type', 'weight'),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.lte(weightMaxDateMs))
    );
  const profileQuery = database.get('users').query(Q.where('deleted_at', Q.eq(null)));

  const subscriptions = [
    workoutLogsQuery
      .observeWithColumns([
        'started_at',
        'completed_at',
        'paused_ms',
        'calories_burned',
        'calories_source',
        'calories_estimate_weight_kg',
        'activity',
        'effort',
        'distance_m',
        'deleted_at',
        'workout_name',
        'type',
        'timezone',
      ])
      .subscribe({ next: onChange }),
    stepsQuery.observeWithColumns(['value']).subscribe({ next: onChange }),
    weightQuery
      .observeWithColumns(['value', 'unit', 'date', 'timezone', 'updated_at', 'deleted_at'])
      .subscribe({ next: onChange }),
    profileQuery
      .observeWithColumns([
        'gender',
        'activity_level',
        'date_of_birth',
        'fitness_goal',
        'lifting_experience',
        'deleted_at',
      ])
      .subscribe({ next: onChange }),
  ];

  return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
}
