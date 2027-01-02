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
