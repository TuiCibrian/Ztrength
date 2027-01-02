import { z } from 'zod';

import rawNutritionRules from '@/data/rules/nutrition.json';

const macroSplit = z
  .strictObject({
    carbsPct: z.number().min(5).max(80),
    proteinPct: z.number().min(5).max(60),
    fatsPct: z.number().min(15).max(60),
  })
  .refine((split) => split.carbsPct + split.proteinPct + split.fatsPct === 100, {
    message: 'a macro split must add up to 100',
  });

const gramsPerKg = z.number().min(0.8).max(3.5);
const share = z.number().gt(0).lt(1);

const range = (minLow: number, minHigh: number, maxLow: number, maxHigh: number) =>
  z
    .strictObject({
      min: z.number().min(minLow).max(minHigh),
      max: z.number().min(maxLow).max(maxHigh),
    })
    .refine((bounds) => bounds.min < bounds.max, { message: 'min must be below max' });

const containerDrawing = z.enum(['glass', 'bottle', 'flask']);

const builtInContainerSchema = z.strictObject({
  key: containerDrawing,
  drawing: containerDrawing,
  amountMl: z.number().int().min(1).max(5000),
});

const waterRulesSchema = z.strictObject({
  goal: z
    .strictObject({
      mlPerKg: z.number().min(5).max(100),
      roundingMl: z.number().int().min(10).max(500),
      workoutMlPerHour: z.number().min(0).max(3000),
      workoutRoundingMl: z.number().int().min(1).max(500),
      manualMinMl: z.number().int().min(100).max(5000),
      manualMaxMl: z.number().int().min(1000).max(20000),
    })
    .refine((goal) => goal.manualMinMl < goal.manualMaxMl, {
      message: 'the minimum manual goal must be below the maximum',
    }),
  builtInContainers: z
    .array(builtInContainerSchema)
    .length(3)
    .refine(
      (containers) =>
        new Set(containers.map(({ key }) => key)).size === 3 &&
        new Set(containers.map(({ drawing }) => drawing)).size === 3,
      { message: 'each built-in container key and drawing must appear once' }
    ),
  containers: z
    .strictObject({
      minAmountMl: z.number().int().min(10).max(500),
      maxAmountMl: z.number().int().min(100).max(10000),
      maxNameLength: z.number().int().min(1).max(100),
      maxCustom: z.number().int().min(1).max(100),
    })
    .refine((containers) => containers.minAmountMl < containers.maxAmountMl, {
      message: 'the minimum container amount must be below the maximum',
    }),
  logs: z
    .strictObject({
      minAmountMl: z.number().int().min(1).max(500),
      maxAmountMl: z.number().int().min(100).max(20000),
    })
    .refine((logs) => logs.minAmountMl < logs.maxAmountMl, {
      message: 'the minimum water log amount must be below the maximum',
    }),
  glasses: z.strictObject({
    maxDrawn: z.number().int().min(1).max(30),
  }),
  weeklyAverage: z.strictObject({
    days: z.number().int().min(1).max(14),
  }),
  reminders: z
    .strictObject({
      defaultStartHour: z.number().int().min(0).max(23),
      defaultEndHour: z.number().int().min(0).max(23),
      defaultEveryHours: z.number().int().min(1).max(12),
      minEveryHours: z.number().int().min(1).max(12),
      maxEveryHours: z.number().int().min(1).max(12),
    })
    .refine((reminders) => reminders.defaultStartHour < reminders.defaultEndHour, {
      message: 'water reminder hours must start before they end',
    })
    .refine(
      (reminders) =>
        reminders.minEveryHours <= reminders.defaultEveryHours &&
        reminders.defaultEveryHours <= reminders.maxEveryHours,
      { message: 'water reminder frequency must sit inside its bounds' }
    ),
});

const activityTargetRulesSchema = z
  .strictObject({
    lookbackDays: z.number().int().min(7).max(60),
    minRecordDays: z.number().int().min(1).max(60),
    estimatedDailyKcalByLevel: z.strictObject({
      '1': z.number().int().min(0).max(2000),
      '2': z.number().int().min(0).max(2000),
      '3': z.number().int().min(0).max(2000),
      '4': z.number().int().min(0).max(2000),
      '5': z.number().int().min(0).max(2000),
    }),
  })
  .refine((rules) => rules.minRecordDays <= rules.lookbackDays, {
    message: 'minRecordDays cannot exceed lookbackDays',
  });

const weekendCaloriesRulesSchema = z
  .strictObject({
    defaultExtraKcal: z.number().int().min(0).max(1500),
    stepKcal: z.number().int().min(10).max(500),
    minExtraKcal: z.number().int().min(0).max(1000),
    maxExtraKcal: z.number().int().min(500).max(3000),
  })
  .refine(
    (rules) =>
      rules.minExtraKcal <= rules.defaultExtraKcal &&
      rules.defaultExtraKcal <= rules.maxExtraKcal &&
      (rules.defaultExtraKcal - rules.minExtraKcal) % rules.stepKcal === 0,
    { message: 'weekend extra bounds must contain the default in whole steps' }
  );

const fastingPlanIds = ['12_12', '14_10', '16_8', '20_4', '23_1', '5_2', '6_1'] as const;

const fastingPlanSchema = z.strictObject({
  id: z.enum(fastingPlanIds),
  kind: z.enum(['daily', 'weekly']),
  fastingMinutes: z.number().int().min(60).max(1440),
  eatingMinutes: z.number().int().min(0).max(1380),
  warning: z.boolean(),
  lowCalorieDays: z.number().int().min(0).max(6),
});

const fastingRulesSchema = z
  .strictObject({
    minTargetMinutes: z.number().int().min(30).max(1440),
    maxTargetMinutes: z.number().int().min(1440).max(10080),
    warningAge: z.number().int().min(16).max(21),
    plans: z
      .array(fastingPlanSchema)
      .length(fastingPlanIds.length)
      .refine(
        (plans) =>
          new Set(plans.map((plan) => plan.id)).size === plans.length &&
          plans.every((plan) =>
            plan.kind === 'daily'
              ? plan.fastingMinutes + plan.eatingMinutes === 1440 && plan.lowCalorieDays === 0
              : plan.eatingMinutes === 0 && plan.lowCalorieDays > 0 && plan.fastingMinutes === 1440
          ),
        { message: 'fasting plans must be unique and make a complete day' }
      ),
  })
  .refine((rules) => rules.minTargetMinutes <= rules.maxTargetMinutes, {
    message: 'fasting target bounds must be ordered',
  });

const recipeRulesSchema = z
  .strictObject({
    minTotalMinutes: z.number().int().min(1).max(60),
    maxTotalMinutes: z.number().int().min(60).max(1440),
    maxSteps: z.number().int().min(1).max(200),
    maxStepTextLength: z.number().int().min(1).max(2000),
    maxTimerSeconds: z.number().int().min(1).max(86400),
    maxViewServings: z.number().int().min(2).max(1000),
  })
  .refine((rules) => rules.minTotalMinutes < rules.maxTotalMinutes, {
    message: 'recipe time bounds must be ordered',
  });

const usualFoodsRulesSchema = z
  .strictObject({
    minHistoryDays: z.number().int().min(1).max(90),
    mealWeight: z.number().min(0).max(50),
    weekdayWeight: z.number().min(0).max(50),
    hourWeight: z.number().min(0).max(50),
    recentWeight: z.number().min(0).max(50),
    hourWindowMinutes: z.number().int().min(1).max(720),
    maxUsualShown: z.number().int().min(1).max(10),
    recentLimit: z.number().int().min(1).max(20),
    togetherMinDays: z.number().int().min(2).max(90),
    togetherMinFoods: z.number().int().min(2).max(4),
    togetherMaxFoods: z.number().int().min(2).max(4),
    maxTogetherShown: z.number().int().min(1).max(10),
  })
  .refine((rules) => rules.mealWeight > rules.weekdayWeight, {
    message: 'a matching meal must weigh more than a matching weekday',
  })
  .refine((rules) => rules.weekdayWeight > rules.hourWeight, {
    message: 'a matching weekday must weigh more than a similar hour',
  })
  .refine((rules) => rules.hourWeight > rules.recentWeight, {
    message: 'a similar hour must weigh more than recency',
  })
  .refine((rules) => rules.togetherMinFoods <= rules.togetherMaxFoods, {
    message: 'together set bounds must be ordered',
  })
  .refine((rules) => rules.togetherMinDays >= rules.minHistoryDays, {
    message: 'together days cannot be fewer than the history needed to show the section',
  });

const ratingCutPoints = z
  .strictObject({
    lowMax: z.number().min(0).max(100),
    highAbove: z.number().min(0).max(200),
  })
  .refine((points) => points.lowMax < points.highAbove, {
    message: 'a food rating cut point must go low then high',
  });

const foodRatingRulesSchema = z.strictObject({
  drinkFactor: z.number().gt(0).lte(1),
  fat: ratingCutPoints,
  saturatedFat: ratingCutPoints,
  sugars: ratingCutPoints,
  salt: ratingCutPoints,
  protein: z
    .strictObject({
      sourceMinPercent: z.number().min(1).max(50),
      highMinPercent: z.number().min(1).max(80),
      kcalPerG: z.number().min(1).max(10),
    })
    .refine((rules) => rules.sourceMinPercent < rules.highMinPercent, {
      message: 'protein source and high percentages must be ordered',
    }),
  fiber: z
    .strictObject({
      sourceMin: z.number().min(0).max(50),
      highMin: z.number().min(0).max(100),
    })
    .refine((rules) => rules.sourceMin < rules.highMin, {
      message: 'fiber source and high amounts must be ordered',
    }),
  sodiumToSaltFactor: z.number().min(2).max(3),
  milligramsPerGram: z.literal(1000),
});

const nutritionRulesSchema = z.strictObject({
  minCalories: z.strictObject({
    female: z.number().int().min(1000).max(3000),
    male: z.number().int().min(1000).max(3000),
    bmrShare: z.number().min(0.5).max(1),
  }),
  underweightBmi: z.number().min(15).max(21),
  macroSplits: z.strictObject({
    weight_loss: macroSplit,
    endurance: macroSplit,
    hypertrophy: macroSplit,
    strength: macroSplit,
    general: macroSplit,
  }),
  protein: z.strictObject({
    gramsPerKgFatFreeMass: z.strictObject({
      weight_loss: z.number().min(1).max(4),
      hypertrophy: z.number().min(1).max(4),
    }),
    gramsPerKgBodyweight: z.strictObject({
      weight_loss: gramsPerKg,
      hypertrophy: gramsPerKg,
      strength: gramsPerKg,
      general: gramsPerKg,
      endurance: gramsPerKg,
    }),
    gramsPerKgBodyweightInDeficit: gramsPerKg,
    referenceBmi: z.number().min(20).max(35),
    maxCalorieShare: z.number().min(0.3).max(0.9),
    minFatCalorieShare: z.number().min(0.1).max(0.4),
  }),
  trainingDayCarbs: z.strictObject({
    maxTrainingDayRaiseShare: z.number().gt(0).max(0.6),
    maxRestDayCutShare: z.number().gt(0).max(0.4),
  }),
  activityTarget: activityTargetRulesSchema,
  savedItems: z.strictObject({
    maxItems: z.number().int().min(1).max(20),
    maxCandidates: z.number().int().min(1).max(500),
    maxNameChars: z.number().int().min(20).max(200),
    maxPhraseChars: z.number().int().min(50).max(500),
    maxGrams: z.number().min(500).max(20000),
  }),
  foodAliases: z.strictObject({
    maxPerTarget: z.number().int().min(1).max(50),
    maxNameLength: z.number().int().min(10).max(100),
  }),
  mealTypeInference: z.strictObject({
    recentLogWindowMinutes: z.number().int().min(1).max(180),
  }),
  mealGeneration: z.strictObject({
    minDescriptionLength: z.number().int().min(1).max(100),
  }),
  mealPlausibility: z.strictObject({
    negligibleKcal: z.number().positive(),
    energyToleranceShare: share,
    energySlackKcal: z.number().min(0),
    massToleranceShare: share,
    massSlackG: z.number().min(0),
    maxKcalPerGram: z.number().min(9).max(12),
    densitySlackKcal: z.number().min(0),
  }),
  historicalNutrition: z
    .strictObject({
      lookbackDays: z.number().int().min(7).max(90),
      minDaysWithNutrition: z.number().int().min(1),
      minWeightEntries: z.number().int().min(2).max(10),
    })
    .refine((rules) => rules.minDaysWithNutrition <= rules.lookbackDays, {
      message: 'minDaysWithNutrition cannot exceed lookbackDays',
    }),
  frequentFoods: z.strictObject({
    lookbackDays: z.number().int().min(7).max(365),
  }),
  usualFoods: usualFoodsRulesSchema,
  foodRating: foodRatingRulesSchema,
  healthPrefill: z
    .strictObject({
      weightLookbackDays: z.number().int().min(30).max(3650),
      heightLookbackDays: z.number().int().min(365).max(36_500),
      bodyFatMaxAgeDays: z.number().int().min(7).max(3650),
      skipMaxWeightAgeDays: z.number().int().min(7).max(3650),
    })
    .refine((rules) => rules.skipMaxWeightAgeDays <= rules.weightLookbackDays, {
      message: 'a weight too old to skip the screen cannot be older than the lookback',
    }),
  water: waterRulesSchema,
  weekendCalories: weekendCaloriesRulesSchema,
  fasting: fastingRulesSchema,
  recipe: recipeRulesSchema,
  bodyLimits: z.strictObject({
    heightCm: range(50, 150, 200, 300),
    weightKg: range(10, 60, 150, 500),
    bodyFatPercent: range(1, 10, 50, 90),
    girthCm: range(5, 30, 150, 400),
  }),
  scale: z.strictObject({
    weightKg: range(10, 50, 150, 500),
    impedanceOhm: range(50, 300, 800, 3000),
    stability: z.strictObject({
      steadyFrames: z.number().int().min(2).max(30),
      steadyMs: z.number().int().min(500).max(10_000),
      settlingMs: z.number().int().min(500).max(15_000),
      newWeighInPauseMs: z.number().int().min(2000).max(60_000),
      bodyMeasurementPatienceMs: z.number().int().min(1000).max(15_000),
    }),
    duplicate: z.strictObject({
      sameScaleWindowMinutes: z.number().min(0.5).max(30),
      sameScaleDeltaKg: z.number().min(0.01).max(1),
      metricWindowMinutes: z.number().min(0.5).max(60),
      metricDeltaKg: z.number().min(0.01).max(1),
      metricBodyFatDeltaPercent: z.number().min(0.01).max(2),
      undoRepeatSeconds: z.number().int().min(1).max(120),
    }),
    household: z.strictObject({
      deltaKg: z.number().min(1).max(20),
      deltaShare: share,
      weeklyGrowthKg: z.number().min(0).max(5),
      maxDeltaKg: z.number().min(5).max(50),
      pendingPurgeDays: z.number().int().min(1).max(60),
    }),
    trainedMinActivityLevel: z.number().int().min(1).max(5),
    memoryTimestampMaxAgeDays: z.number().int().min(1).max(3650),
  }),
});

export type NutritionRules = z.infer<typeof nutritionRulesSchema>;

export function parseNutritionRules(input: unknown): NutritionRules {
  return nutritionRulesSchema.parse(input);
}

export const nutritionRules = parseNutritionRules(rawNutritionRules);
