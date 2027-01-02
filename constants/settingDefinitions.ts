import { AI_PROVIDER_KINDS } from '@/constants/ai';
import {
  type CoachPersonaId,
  type CustomCoachPersona,
  parseCoachPersonaId,
  parseCustomPersona,
  serializeCustomPersona,
} from '@/constants/coachPersonas';
import { DEFAULT_REST_SECONDS } from '@/constants/restTimer';
import {
  ACTIVE_GYM_ID_SETTING_TYPE,
  ACTIVITY_TARGET_INVITE_DISMISSED_SETTING_TYPE,
  ACTIVITY_TARGET_SETTING_TYPE,
  ACTIVITY_TARGET_STEPS_SETTING_TYPE,
  ADVANCED_DATA_MANAGEMENT_SETTING_TYPE,
  AI_CONSENT_RECORDS_SETTING_TYPE,
  AI_FALLBACK_SETTING_TYPE,
  AI_IMAGE_QUALITY_SETTING_TYPE,
  AI_MEAL_CAMERA_FLOW_SETTING_TYPE,
  AI_PROVIDER_ORDER_SETTING_TYPE,
  type AiMealCameraFlow,
  ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE,
  APP_LOCK_SCOPES_SETTING_TYPE,
  type AppLockScope,
  AUTO_START_REST_TIMER_SETTING_TYPE,
  BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE,
  CLAUDE_MODEL_SETTING_TYPE,
  COACH_CUSTOM_PERSONA_SETTING_TYPE,
  COACH_PERSONA_SETTING_TYPE,
  COMEBACK_STATE_SETTING_TYPE,
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  CYCLE_NOTIFICATION_STYLE_SETTING_TYPE,
  CYCLE_PIN_SUGGESTED_SETTING_TYPE,
  CYCLE_QUICK_LOG_SETTING_TYPE,
  CYCLE_SHOW_FERTILITY_SETTING_TYPE,
  CYCLE_SHOW_PREDICTIONS_SETTING_TYPE,
  CYCLE_VARIABILITY_HINT_SETTING_TYPE,
  type CycleNotificationStyle,
  DEFAULT_FOOD_QUICK_ACTIONS,
  DEFAULT_REST_SECONDS_SETTING_TYPE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  ENABLE_CLAUDE_SETTING_TYPE,
  ENABLE_FASTED_DAY_SETTING_TYPE,
  ENERGY_UNIT_SETTING_TYPE,
  type EnergyUnit,
  FASTING_FOOD_PROMPT_FAST_ID_SETTING_TYPE,
  FASTING_LAST_PLAN_SETTING_TYPE,
  FASTING_NOTIFY_AT_TARGET_SETTING_TYPE,
  FASTING_WEEKLY_DAYS_SETTING_TYPE,
  FOOD_DIARY_COMPACT_SETTING_TYPE,
  FOOD_DIARY_GROUPING_SETTING_TYPE,
  FOOD_QUICK_ACTIONS_SETTING_TYPE,
  type FoodDiaryGrouping,
  FRESH_START_STATE_SETTING_TYPE,
  GLUCOSE_UNIT_SETTING_TYPE,
  type GlucoseUnit,
  GUEST_USERNAME_SETTING_TYPE,
  HAPTIC_FEEDBACK_SETTING_TYPE,
  HEALTH_ACTIVITIES_ASK_BEFORE_ADDING_SETTING_TYPE,
  HOME_HEATMAP_LAYOUT_SETTING_TYPE,
  HOME_HEATMAPS_SETTING_TYPE,
  type HomeHeatmapLayout,
  type HomeHeatmaps,
  INCLUDE_FIBER_IN_CARBS_SETTING_TYPE,
  INTUITIVE_EATING_MODE_SETTING_TYPE,
  LABEL_ENERGY_UNIT_SETTING_TYPE,
  type LabelEnergyUnitChoice,
  MONTH_REPORT_DISMISSED_MONTH_SETTING_TYPE,
  NAV_CENTER_ACTION_SETTING_TYPE,
  type NavCenterAction,
  NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE,
  NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE,
  NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE,
  NOTIFICATIONS_REST_TIMER_SETTING_TYPE,
  NOTIFICATIONS_WEEKLY_REVIEW_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE,
  ON_DEVICE_ENGINE_SETTING_TYPE,
  parseAiMealCameraFlow,
  parseAppLockScopes,
  parseCycleNotificationStyle,
  parseEnergyUnit,
  parseFoodDiaryGrouping,
  parseFoodQuickActions,
  parseGlucoseUnit,
  parseHomeHeatmapLayout,
  parseHomeHeatmaps,
  parseLabelEnergyUnitChoice,
  parseNavCenterAction,
  parsePreviousColumn,
  parseRestAlertSound,
  parseRestHapticStrength,
  parseRestHeadsUpSeconds,
  parseSpeechEngineChoice,
  parseSpeechLocalModelChoice,
  parseVoiceAutoSendSeconds,
  parseWorkoutAutonomy,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  PREVIOUS_COLUMN_SETTING_TYPE,
  type PreviousColumn,
  READ_HEALTH_ACTIVITIES_SETTING_TYPE,
  READ_HEALTH_BLOOD_PRESSURE_SETTING_TYPE,
  READ_HEALTH_BODY_METRICS_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_GLUCOSE_SETTING_TYPE,
  READ_HEALTH_NUTRITION_SETTING_TYPE,
  READ_HEALTH_RESTING_PULSE_SETTING_TYPE,
  RECORD_NOTICES_SETTING_TYPE,
  RECORD_SOUND_SETTING_TYPE,
  REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE,
  REST_ALERT_SOUND_SETTING_TYPE,
  REST_GAME_SETTING_TYPE,
  REST_HAPTIC_STRENGTH_SETTING_TYPE,
  REST_HEADS_UP_SECONDS_SETTING_TYPE,
  REST_TIMER_HAPTICS_SETTING_TYPE,
  type RestAlertSound,
  type RestHapticStrength,
  type RestHeadsUpSeconds,
  REVIEW_WEEKDAY_SETTING_TYPE,
  SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE,
  SENSOR_AUTO_CONNECT_SETTING_TYPE,
  serializeAppLockScopes,
  serializeFoodQuickActions,
  SETUP_NUDGES_DISMISSED_SETTING_TYPE,
  SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE,
  SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE,
  SHOW_DAILY_WATER_PROMPT_SETTING_TYPE,
  SHOW_FOOD_WEIGHT_UNITS_SETTING_TYPE,
  SHOW_HOME_STEPS_SETTING_TYPE,
  SHOW_WEIGHT_PREDICTION_SETTING_TYPE,
  SPEECH_ENGINE_SETTING_TYPE,
  SPEECH_LOCAL_MODEL_SETTING_TYPE,
  type SpeechEngineChoice,
  type SpeechLocalModelChoice,
  THEME_BACKGROUND_SETTING_TYPE,
  THEME_PLATED_SETTING_TYPE,
  TRACKING_FOCUS_SETTING_TYPE,
  TRAINING_CARB_DAYS_SETTING_TYPE,
  type Units,
  USE_BF_FOR_CALCULATIONS_SETTING_TYPE,
  USE_HOSTED_AI_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
  USE_OCR_BEFORE_AI_SETTING_TYPE,
  USE_THINKING_MODE_SETTING_TYPE,
  VOICE_AUTO_SEND_SECONDS_SETTING_TYPE,
  VOICE_COMMAND_TOOLS_SETTING_TYPE,
  type VoiceAutoSendSeconds,
  WATER_GOAL_AUTOMATIC_SETTING_TYPE,
  WATER_MANUAL_GOAL_ML_SETTING_TYPE,
  WATER_REMINDER_END_HOUR_SETTING_TYPE,
  WATER_REMINDER_EVERY_HOURS_SETTING_TYPE,
  WATER_REMINDER_START_HOUR_SETTING_TYPE,
  WATER_REMINDERS_ENABLED_SETTING_TYPE,
  WATER_WORKOUT_BONUS_SETTING_TYPE,
  WEEK_START_SETTING_TYPE,
  WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
  WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
  WEEKLY_REVIEW_WELCOME_SEEN_SETTING_TYPE,
  WORKOUT_AUTONOMY_SETTING_TYPE,
  WORKOUT_VIEW_SETTING_TYPE,
  type WorkoutAutonomy,
  WRITE_HEALTH_BODY_METRICS_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_NUTRITION_SETTING_TYPE,
  WRITE_HEALTH_WORKOUTS_SETTING_TYPE,
  YEAR_REVIEW_DISMISSED_YEAR_SETTING_TYPE,
} from '@/constants/settings';
import { parseTrackingFocus, type TrackingFocus } from '@/constants/trackingFocus';
import { type AiConsentRecords, parseAiConsentRecords } from '@/utils/aiConsent';
import { type AiImageTier, parseAiImageTier } from '@/utils/aiImagePlan';
import { parseAiProviderOrder, serializeAiProviderOrder } from '@/utils/aiProviderOrder';
import { parseThinkingLevel, type ThinkingLevel } from '@/utils/aiThinkingLevel';
import {
  type ComebackState,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import {
  DEFAULT_FASTING_PLAN_ID,
  type FastingPlanId,
  isFastingPlanId,
  parseFastingPlanId,
  parseFastingWeeklyDays,
  serializeFastingWeeklyDays,
} from '@/utils/fasting/plans';
import {
  emptyFreshStartState,
  parseFreshStartState,
  serializeFreshStartState,
} from '@/utils/freshStart/state';
import type { FreshStartState } from '@/utils/freshStart/types';
import { type OnDeviceEngineChoice, parseOnDeviceEngineChoice } from '@/utils/onDeviceEngine';
import { clampRestSeconds } from '@/utils/restTimer';
import {
  parseDismissedSetupNudges,
  serializeDismissedSetupNudges,
  type SetupNudgeTrigger,
} from '@/utils/setupNudge';
import { parseTrainingCarbDays, serializeTrainingCarbDays } from '@/utils/trainingDayCarbs';
import type { WeekStart } from '@/utils/trainingProfile';
import { clampManualWaterGoalMl } from '@/utils/water/goal';
import { waterRules } from '@/utils/water/rules';
import {
  parseWeekendCalorieEnabledFrom,
  serializeWeekendCalorieEnabledFrom,
} from '@/utils/weekCalories';
import {
  parseWeekendCalorieExtra,
  serializeWeekendCalorieExtra,
  weekendCaloriesRules,
} from '@/utils/weekendCalories';
import { parseWeekStartPreference, serializeWeekStartPreference } from '@/utils/weekStart';

export type SettingDefinition<T> = {
  type: string;
  defaultValue: T;
  parse: (raw: string) => T;
  serialize: (value: T) => string;
};

const booleanSetting = (type: string, defaultValue: boolean): SettingDefinition<boolean> => ({
  type,
  defaultValue,
  parse: (raw) => raw === 'true',
  serialize: (value) => String(value),
});

const optionalBooleanSetting = (type: string): SettingDefinition<boolean | null> => ({
  type,
  defaultValue: null,
  parse: (raw) => {
    if (raw === 'true') {
      return true;
    }

    if (raw === 'false') {
      return false;
    }

    return null;
  },
  serialize: (value) => (value === null ? '' : String(value)),
});

const textSetting = (type: string): SettingDefinition<string> => ({
  type,
  defaultValue: '',
  parse: (raw) => raw,
  serialize: (value) => value,
});

const choiceSetting = <T extends string>(
  type: string,
  parse: (raw: string) => T
): SettingDefinition<T> => ({ type, defaultValue: parse(''), parse, serialize: (value) => value });

const DEFAULT_REVIEW_WEEKDAY = 1;
const isWeekday = (value: number) => Number.isInteger(value) && value >= 0 && value <= 6;

const isWaterHour = (value: number) => Number.isInteger(value) && value >= 0 && value <= 23;

const waterHourSetting = (type: string, defaultValue: number): SettingDefinition<number> => ({
  type,
  defaultValue,
  parse: (raw) => {
    if (raw.trim() === '') {
      return defaultValue;
    }

    const value = Number(raw);
    return isWaterHour(value) ? value : defaultValue;
  },
  serialize: (value) => {
    if (!isWaterHour(value)) {
      throw new Error('Invalid water reminder hour');
    }

    return String(value);
  },
});

const waterEveryHoursSetting: SettingDefinition<number> = {
  type: WATER_REMINDER_EVERY_HOURS_SETTING_TYPE,
  defaultValue: waterRules.reminders.defaultEveryHours,
  parse: (raw) => {
    const { minEveryHours, maxEveryHours, defaultEveryHours } = waterRules.reminders;
    const value = Number(raw);
    return raw.trim() !== '' &&
      Number.isInteger(value) &&
      value >= minEveryHours &&
      value <= maxEveryHours
      ? value
      : defaultEveryHours;
  },
  serialize: (value) => {
    const { minEveryHours, maxEveryHours } = waterRules.reminders;
    if (!Number.isInteger(value) || value < minEveryHours || value > maxEveryHours) {
      throw new Error('Invalid water reminder frequency');
    }

    return String(value);
  },
};

export type WorkoutView = 'inline' | 'guided';

export const SETTINGS = {
  connectHealthData: booleanSetting(CONNECT_HEALTH_DATA_SETTING_TYPE, false),
  readHealthData: booleanSetting(READ_HEALTH_DATA_SETTING_TYPE, false),
  writeHealthData: booleanSetting(WRITE_HEALTH_DATA_SETTING_TYPE, false),
  readHealthBodyMetrics: booleanSetting(READ_HEALTH_BODY_METRICS_SETTING_TYPE, true),
  writeHealthBodyMetrics: booleanSetting(WRITE_HEALTH_BODY_METRICS_SETTING_TYPE, true),
  readHealthNutrition: booleanSetting(READ_HEALTH_NUTRITION_SETTING_TYPE, true),
  writeHealthNutrition: booleanSetting(WRITE_HEALTH_NUTRITION_SETTING_TYPE, true),
  writeHealthWorkouts: booleanSetting(WRITE_HEALTH_WORKOUTS_SETTING_TYPE, true),
  readHealthActivities: booleanSetting(READ_HEALTH_ACTIVITIES_SETTING_TYPE, false),
  healthActivitiesAskBeforeAdding: booleanSetting(
    HEALTH_ACTIVITIES_ASK_BEFORE_ADDING_SETTING_TYPE,
    true
  ),
  glucoseUnit: choiceSetting<GlucoseUnit>(GLUCOSE_UNIT_SETTING_TYPE, parseGlucoseUnit),
  readHealthBloodPressure: booleanSetting(READ_HEALTH_BLOOD_PRESSURE_SETTING_TYPE, false),
  readHealthGlucose: booleanSetting(READ_HEALTH_GLUCOSE_SETTING_TYPE, false),
  readHealthRestingPulse: booleanSetting(READ_HEALTH_RESTING_PULSE_SETTING_TYPE, false),
  notificationsWorkoutReminders: booleanSetting(
    NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE,
    false
  ),
  notificationsActiveWorkout: booleanSetting(NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE, false),
  notificationsNutritionOverview: booleanSetting(
    NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE,
    false
  ),
  notificationsMenstrualCycle: booleanSetting(NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE, false),
  notificationsRestTimer: booleanSetting(NOTIFICATIONS_REST_TIMER_SETTING_TYPE, false),
  notificationsWorkoutDuration: booleanSetting(NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE, false),
  useOcrBeforeAi: booleanSetting(USE_OCR_BEFORE_AI_SETTING_TYPE, false),
  useMusclogFreeTier: booleanSetting(USE_MUSCLOG_FREE_TIER_SETTING_TYPE, false),
  sendFoundationFoodsToLlm: booleanSetting(SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE, true),
  showDailyMoodPrompt: booleanSetting(SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE, true),
  showDailyWaterPrompt: booleanSetting(SHOW_DAILY_WATER_PROMPT_SETTING_TYPE, true),
  showDailySupplementPrompt: booleanSetting(SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE, true),
  waterGoalAutomatic: booleanSetting(WATER_GOAL_AUTOMATIC_SETTING_TYPE, true),
  waterWorkoutBonus: booleanSetting(WATER_WORKOUT_BONUS_SETTING_TYPE, true),
  waterManualGoalMl: {
    type: WATER_MANUAL_GOAL_ML_SETTING_TYPE,
    defaultValue: null,
    parse: (raw) => {
      if (raw.trim() === '') {
        return null;
      }

      const value = Number(raw);
      return Number.isFinite(value) && value > 0 ? clampManualWaterGoalMl(value) : null;
    },
    serialize: (value) => (value === null ? '' : String(clampManualWaterGoalMl(value))),
  } satisfies SettingDefinition<number | null>,
  waterRemindersEnabled: booleanSetting(WATER_REMINDERS_ENABLED_SETTING_TYPE, false),
  waterReminderStartHour: waterHourSetting(
    WATER_REMINDER_START_HOUR_SETTING_TYPE,
    waterRules.reminders.defaultStartHour
  ),
  waterReminderEndHour: waterHourSetting(
    WATER_REMINDER_END_HOUR_SETTING_TYPE,
    waterRules.reminders.defaultEndHour
  ),
  waterReminderEveryHours: waterEveryHoursSetting,
  alwaysAllowFoodEditing: booleanSetting(ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE, false),
  showFoodWeightUnits: booleanSetting(SHOW_FOOD_WEIGHT_UNITS_SETTING_TYPE, false),
  showWeightPrediction: booleanSetting(SHOW_WEIGHT_PREDICTION_SETTING_TYPE, true),
  requireExportEncryption: booleanSetting(REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, true),
  disableMinimumCalories: booleanSetting(DISABLE_MINIMUM_CALORIES_SETTING_TYPE, false),
  useBfForCalculations: booleanSetting(USE_BF_FOR_CALCULATIONS_SETTING_TYPE, false),
  intuitiveEatingMode: booleanSetting(INTUITIVE_EATING_MODE_SETTING_TYPE, false),
  enableFastedDay: booleanSetting(ENABLE_FASTED_DAY_SETTING_TYPE, false),
  fastingLastPlan: {
    type: FASTING_LAST_PLAN_SETTING_TYPE,
    defaultValue: DEFAULT_FASTING_PLAN_ID,
    parse: parseFastingPlanId,
    serialize: (value) => {
      if (!isFastingPlanId(value)) {
        throw new Error('Invalid fasting plan');
      }

      return value;
    },
  } satisfies SettingDefinition<FastingPlanId>,
  fastingWeeklyDays: {
    type: FASTING_WEEKLY_DAYS_SETTING_TYPE,
    defaultValue: [],
    parse: parseFastingWeeklyDays,
    serialize: serializeFastingWeeklyDays,
  } satisfies SettingDefinition<number[]>,
  fastingNotifyAtTarget: booleanSetting(FASTING_NOTIFY_AT_TARGET_SETTING_TYPE, false),
  fastingFoodPromptFastId: textSetting(FASTING_FOOD_PROMPT_FAST_ID_SETTING_TYPE),
  trainingCarbDays: {
    type: TRAINING_CARB_DAYS_SETTING_TYPE,
    defaultValue: [],
    parse: parseTrainingCarbDays,
    serialize: serializeTrainingCarbDays,
  } satisfies SettingDefinition<number[]>,
  weekendCalorieExtra: {
    type: WEEKEND_CALORIE_EXTRA_SETTING_TYPE,
    defaultValue: weekendCaloriesRules.minExtraKcal,
    parse: parseWeekendCalorieExtra,
    serialize: serializeWeekendCalorieExtra,
  } satisfies SettingDefinition<number>,
  weekendCalorieEnabledFrom: {
    type: WEEKEND_CALORIE_ENABLED_FROM_SETTING_TYPE,
    defaultValue: '',
    parse: parseWeekendCalorieEnabledFrom,
    serialize: serializeWeekendCalorieEnabledFrom,
  } satisfies SettingDefinition<string>,
  weekStart: {
    type: WEEK_START_SETTING_TYPE,
    defaultValue: null,
    parse: parseWeekStartPreference,
    serialize: serializeWeekStartPreference,
  } satisfies SettingDefinition<WeekStart | null>,
  activityTarget: booleanSetting(ACTIVITY_TARGET_SETTING_TYPE, false),
  activityTargetSteps: booleanSetting(ACTIVITY_TARGET_STEPS_SETTING_TYPE, true),
  activityTargetInviteDismissed: booleanSetting(
    ACTIVITY_TARGET_INVITE_DISMISSED_SETTING_TYPE,
    false
  ),
  includeFiberInCarbs: booleanSetting(INCLUDE_FIBER_IN_CARBS_SETTING_TYPE, true),
  advancedDataManagement: booleanSetting(ADVANCED_DATA_MANAGEMENT_SETTING_TYPE, false),
  bleGenerateChartPayload: booleanSetting(BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, false),
  sensorAutoConnect: booleanSetting(SENSOR_AUTO_CONNECT_SETTING_TYPE, true),
  claudeModel: textSetting(CLAUDE_MODEL_SETTING_TYPE),
  enableClaude: booleanSetting(ENABLE_CLAUDE_SETTING_TYPE, true),
  useHostedAi: booleanSetting(USE_HOSTED_AI_SETTING_TYPE, false),
  aiProviderOrder: {
    type: AI_PROVIDER_ORDER_SETTING_TYPE,
    defaultValue: serializeAiProviderOrder(AI_PROVIDER_KINDS),
    parse: (raw) => serializeAiProviderOrder(parseAiProviderOrder(raw)),
    serialize: (value) => serializeAiProviderOrder(parseAiProviderOrder(value)),
  } satisfies SettingDefinition<string>,
  aiFallback: booleanSetting(AI_FALLBACK_SETTING_TYPE, false),
  thinkingLevel: choiceSetting<ThinkingLevel>(USE_THINKING_MODE_SETTING_TYPE, parseThinkingLevel),
  aiImageQuality: choiceSetting<AiImageTier>(AI_IMAGE_QUALITY_SETTING_TYPE, parseAiImageTier),
  onDeviceEngine: choiceSetting<OnDeviceEngineChoice>(
    ON_DEVICE_ENGINE_SETTING_TYPE,
    parseOnDeviceEngineChoice
  ),
  aiConsentRecords: {
    type: AI_CONSENT_RECORDS_SETTING_TYPE,
    defaultValue: {},
    parse: parseAiConsentRecords,
    serialize: (records) => JSON.stringify(records),
  } satisfies SettingDefinition<AiConsentRecords>,
  premiumConsentVersion: {
    type: PREMIUM_CONSENT_VERSION_SETTING_TYPE,
    defaultValue: null,
    parse: (raw) => {
      const value = Number(raw);

      return Number.isInteger(value) && value > 0 ? value : null;
    },
    serialize: (value) => (value === null ? '' : String(value)),
  } satisfies SettingDefinition<number | null>,
  cycleShowPredictions: booleanSetting(CYCLE_SHOW_PREDICTIONS_SETTING_TYPE, true),
  cycleShowFertility: booleanSetting(CYCLE_SHOW_FERTILITY_SETTING_TYPE, false),
  cycleNotificationStyle: choiceSetting<CycleNotificationStyle>(
    CYCLE_NOTIFICATION_STYLE_SETTING_TYPE,
    parseCycleNotificationStyle
  ),
  cycleQuickLog: textSetting(CYCLE_QUICK_LOG_SETTING_TYPE),
  cyclePinSuggested: textSetting(CYCLE_PIN_SUGGESTED_SETTING_TYPE),
  cycleVariabilityHintDismissed: booleanSetting(CYCLE_VARIABILITY_HINT_SETTING_TYPE, false),
  appLockScopes: {
    type: APP_LOCK_SCOPES_SETTING_TYPE,
    defaultValue: [],
    parse: parseAppLockScopes,
    serialize: serializeAppLockScopes,
  } satisfies SettingDefinition<AppLockScope[]>,
  workoutAutonomy: choiceSetting<WorkoutAutonomy>(
    WORKOUT_AUTONOMY_SETTING_TYPE,
    parseWorkoutAutonomy
  ),
  previousColumn: choiceSetting<PreviousColumn>(PREVIOUS_COLUMN_SETTING_TYPE, parsePreviousColumn),
  autoStartRestTimer: booleanSetting(AUTO_START_REST_TIMER_SETTING_TYPE, true),
  restGame: booleanSetting(REST_GAME_SETTING_TYPE, false),
  restTimerHaptics: booleanSetting(REST_TIMER_HAPTICS_SETTING_TYPE, true),
  restAlertSound: choiceSetting<RestAlertSound>(REST_ALERT_SOUND_SETTING_TYPE, parseRestAlertSound),
  recordNotices: booleanSetting(RECORD_NOTICES_SETTING_TYPE, true),
  recordSound: booleanSetting(RECORD_SOUND_SETTING_TYPE, true),
  restHapticStrength: choiceSetting<RestHapticStrength>(
    REST_HAPTIC_STRENGTH_SETTING_TYPE,
    parseRestHapticStrength
  ),
  restHeadsUpSeconds: {
    type: REST_HEADS_UP_SECONDS_SETTING_TYPE,
    defaultValue: parseRestHeadsUpSeconds(''),
    parse: parseRestHeadsUpSeconds,
    serialize: (seconds) => String(seconds),
  } satisfies SettingDefinition<RestHeadsUpSeconds>,
  defaultRestSeconds: {
    type: DEFAULT_REST_SECONDS_SETTING_TYPE,
    defaultValue: DEFAULT_REST_SECONDS,
    parse: (raw) => (raw.trim() === '' ? DEFAULT_REST_SECONDS : clampRestSeconds(Number(raw))),
    serialize: (seconds) => String(clampRestSeconds(seconds)),
  } satisfies SettingDefinition<number>,
  activeGymId: {
    type: ACTIVE_GYM_ID_SETTING_TYPE,
    defaultValue: null,
    parse: (raw) => raw || null,
    serialize: (id) => id ?? '',
  } satisfies SettingDefinition<string | null>,
  showHomeSteps: booleanSetting(SHOW_HOME_STEPS_SETTING_TYPE, true),
  coachPersona: choiceSetting<CoachPersonaId>(COACH_PERSONA_SETTING_TYPE, parseCoachPersonaId),
  coachCustomPersona: {
    type: COACH_CUSTOM_PERSONA_SETTING_TYPE,
    defaultValue: parseCustomPersona(null),
    parse: parseCustomPersona,
    serialize: serializeCustomPersona,
  } satisfies SettingDefinition<CustomCoachPersona>,
  homeHeatmaps: choiceSetting<HomeHeatmaps>(HOME_HEATMAPS_SETTING_TYPE, parseHomeHeatmaps),
  homeHeatmapLayout: choiceSetting<HomeHeatmapLayout>(
    HOME_HEATMAP_LAYOUT_SETTING_TYPE,
    parseHomeHeatmapLayout
  ),
  energyUnit: choiceSetting<EnergyUnit>(ENERGY_UNIT_SETTING_TYPE, parseEnergyUnit),
  labelEnergyUnit: choiceSetting<LabelEnergyUnitChoice>(
    LABEL_ENERGY_UNIT_SETTING_TYPE,
    parseLabelEnergyUnitChoice
  ),
  foodDiaryCompact: booleanSetting(FOOD_DIARY_COMPACT_SETTING_TYPE, false),
  hapticFeedback: booleanSetting(HAPTIC_FEEDBACK_SETTING_TYPE, true),
  themePlated: optionalBooleanSetting(THEME_PLATED_SETTING_TYPE),
  themeBackground: optionalBooleanSetting(THEME_BACKGROUND_SETTING_TYPE),
  aiMealCameraFlow: choiceSetting<AiMealCameraFlow>(
    AI_MEAL_CAMERA_FLOW_SETTING_TYPE,
    parseAiMealCameraFlow
  ),
  foodDiaryGrouping: choiceSetting<FoodDiaryGrouping>(
    FOOD_DIARY_GROUPING_SETTING_TYPE,
    parseFoodDiaryGrouping
  ),
  foodQuickActions: {
    type: FOOD_QUICK_ACTIONS_SETTING_TYPE,
    defaultValue: serializeFoodQuickActions(DEFAULT_FOOD_QUICK_ACTIONS),
    parse: (raw) => serializeFoodQuickActions(parseFoodQuickActions(raw)),
    serialize: (value) => serializeFoodQuickActions(parseFoodQuickActions(value)),
  } satisfies SettingDefinition<string>,
  voiceCommandTools: textSetting(VOICE_COMMAND_TOOLS_SETTING_TYPE),
  voiceAutoSendSeconds: {
    type: VOICE_AUTO_SEND_SECONDS_SETTING_TYPE,
    defaultValue: parseVoiceAutoSendSeconds(''),
    parse: parseVoiceAutoSendSeconds,
    serialize: (seconds) => String(seconds),
  } satisfies SettingDefinition<VoiceAutoSendSeconds>,
  navCenterAction: choiceSetting<NavCenterAction>(
    NAV_CENTER_ACTION_SETTING_TYPE,
    parseNavCenterAction
  ),
  speechEngine: choiceSetting<SpeechEngineChoice>(
    SPEECH_ENGINE_SETTING_TYPE,
    parseSpeechEngineChoice
  ),
  speechLocalModel: choiceSetting<SpeechLocalModelChoice>(
    SPEECH_LOCAL_MODEL_SETTING_TYPE,
    parseSpeechLocalModelChoice
  ),
  workoutView: choiceSetting<WorkoutView>(WORKOUT_VIEW_SETTING_TYPE, (raw) =>
    raw === 'guided' ? 'guided' : 'inline'
  ),
  reviewWeekday: {
    type: REVIEW_WEEKDAY_SETTING_TYPE,
    defaultValue: DEFAULT_REVIEW_WEEKDAY,
    parse: (raw) => {
      if (raw.trim() === '') {
        return DEFAULT_REVIEW_WEEKDAY;
      }

      const value = Number(raw);
      return isWeekday(value) ? value : DEFAULT_REVIEW_WEEKDAY;
    },
    serialize: (value) => {
      if (!isWeekday(value)) {
        throw new Error('Invalid weekday');
      }

      return String(value);
    },
  } satisfies SettingDefinition<number>,
  notificationsWeeklyReview: booleanSetting(NOTIFICATIONS_WEEKLY_REVIEW_SETTING_TYPE, false),
  weeklyReviewWelcomeSeen: booleanSetting(WEEKLY_REVIEW_WELCOME_SEEN_SETTING_TYPE, false),
  comebackState: {
    type: COMEBACK_STATE_SETTING_TYPE,
    defaultValue: parseComebackState(null),
    parse: parseComebackState,
    serialize: serializeComebackState,
  } satisfies SettingDefinition<ComebackState>,
  freshStartState: {
    type: FRESH_START_STATE_SETTING_TYPE,
    defaultValue: emptyFreshStartState(),
    parse: parseFreshStartState,
    serialize: serializeFreshStartState,
  } satisfies SettingDefinition<FreshStartState>,
  yearReviewDismissedYear: {
    type: YEAR_REVIEW_DISMISSED_YEAR_SETTING_TYPE,
    defaultValue: null,
    parse: (raw: string) => {
      const year = Number(raw);
      return raw !== '' && Number.isInteger(year) ? year : null;
    },
    serialize: (value: number | null) => (value === null ? '' : String(value)),
  } satisfies SettingDefinition<number | null>,
  monthReportDismissedMonth: textSetting(MONTH_REPORT_DISMISSED_MONTH_SETTING_TYPE),
  trackingFocus: choiceSetting<TrackingFocus>(TRACKING_FOCUS_SETTING_TYPE, parseTrackingFocus),
  setupNudgesDismissed: {
    type: SETUP_NUDGES_DISMISSED_SETTING_TYPE,
    defaultValue: [],
    parse: parseDismissedSetupNudges,
    serialize: serializeDismissedSetupNudges,
  } satisfies SettingDefinition<SetupNudgeTrigger[]>,
  guestUsername: textSetting(GUEST_USERNAME_SETTING_TYPE),
} as const;

export type SettingName = keyof typeof SETTINGS;

export const HEALTH_READING_READ_SETTINGS = {
  blood_pressure: SETTINGS.readHealthBloodPressure,
  glucose: SETTINGS.readHealthGlucose,
  resting_pulse: SETTINGS.readHealthRestingPulse,
} as const;

export type SettingValue<N extends SettingName> = ReturnType<(typeof SETTINGS)[N]['parse']>;

export function defaultSettings<N extends SettingName>(
  names: readonly N[]
): { [K in N]: SettingValue<K> } {
  return Object.fromEntries(names.map((name) => [name, SETTINGS[name].defaultValue])) as {
    [K in N]: SettingValue<K>;
  };
}

export function readSettings<N extends SettingName>(
  map: ReadonlyMap<string, string>,
  names: readonly N[]
): { [K in N]: SettingValue<K> } {
  return Object.fromEntries(
    names.map((name) => [name, readSetting<unknown>(map, SETTINGS[name])])
  ) as {
    [K in N]: SettingValue<K>;
  };
}

export function readSetting<T>(
  map: ReadonlyMap<string, string>,
  setting: Pick<SettingDefinition<T>, 'type' | 'defaultValue' | 'parse'>
): T {
  const raw = map.get(setting.type);
  return raw === undefined ? setting.defaultValue : setting.parse(raw);
}

export function readFoodWeightUnits(map: ReadonlyMap<string, string>, units: Units): boolean {
  const raw = map.get(SETTINGS.showFoodWeightUnits.type);

  return raw === undefined ? units === 'imperial' : SETTINGS.showFoodWeightUnits.parse(raw);
}
