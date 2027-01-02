import rawJson from '@/data/rules/nutrition.json';
import { nutritionRules, parseNutritionRules } from '@/utils/rules/nutrition';

const mutate = (change: (raw: any) => void) => {
  const raw = structuredClone(rawJson) as any;
  change(raw);
  return raw;
};

describe('v12 nutrition rules', () => {
  it('pins the weekend calories, fasting plans and recipe limits', () => {
    expect(nutritionRules.weekendCalories).toEqual({
      defaultExtraKcal: 300,
      stepKcal: 50,
      minExtraKcal: 0,
      maxExtraKcal: 1500,
    });
    expect(nutritionRules.fasting).toEqual({
      minTargetMinutes: 60,
      maxTargetMinutes: 10080,
      warningAge: 18,
      plans: [
        {
          id: '12_12',
          kind: 'daily',
          fastingMinutes: 720,
          eatingMinutes: 720,
          warning: false,
          lowCalorieDays: 0,
        },
        {
          id: '14_10',
          kind: 'daily',
          fastingMinutes: 840,
          eatingMinutes: 600,
          warning: false,
          lowCalorieDays: 0,
        },
        {
          id: '16_8',
          kind: 'daily',
          fastingMinutes: 960,
          eatingMinutes: 480,
          warning: false,
          lowCalorieDays: 0,
        },
        {
          id: '20_4',
          kind: 'daily',
          fastingMinutes: 1200,
          eatingMinutes: 240,
          warning: true,
          lowCalorieDays: 0,
        },
        {
          id: '23_1',
          kind: 'daily',
          fastingMinutes: 1380,
          eatingMinutes: 60,
          warning: true,
          lowCalorieDays: 0,
        },
        {
          id: '5_2',
          kind: 'weekly',
          fastingMinutes: 1440,
          eatingMinutes: 0,
          warning: true,
          lowCalorieDays: 2,
        },
        {
          id: '6_1',
          kind: 'weekly',
          fastingMinutes: 1440,
          eatingMinutes: 0,
          warning: true,
          lowCalorieDays: 1,
        },
      ],
    });
    expect(nutritionRules.recipe).toEqual({
      minTotalMinutes: 1,
      maxTotalMinutes: 1440,
      maxSteps: 100,
      maxStepTextLength: 500,
      maxTimerSeconds: 86400,
      maxViewServings: 99,
    });
  });

  it.each([
    ['weekend default above maximum', (raw: any) => (raw.weekendCalories.defaultExtraKcal = 2000)],
    [
      'weekend default off its step grid',
      (raw: any) => (raw.weekendCalories.defaultExtraKcal = 325),
    ],
    ['weekend step below bound', (raw: any) => (raw.weekendCalories.stepKcal = 5)],
    ['weekend maximum too low', (raw: any) => (raw.weekendCalories.maxExtraKcal = 400)],
    ['weekend unknown key', (raw: any) => (raw.weekendCalories.surprise = true)],
    ['fasting duplicate plan', (raw: any) => (raw.fasting.plans[1].id = '12_12')],
    ['fasting unknown plan id', (raw: any) => (raw.fasting.plans[0].id = '19_5')],
    ['fasting daily plan not a full day', (raw: any) => (raw.fasting.plans[0].eatingMinutes = 700)],
    [
      'fasting weekly plan without low days',
      (raw: any) => (raw.fasting.plans[5].lowCalorieDays = 0),
    ],
    ['fasting weekly eating minutes', (raw: any) => (raw.fasting.plans[5].eatingMinutes = 60)],
    ['fasting target bounds inverted', (raw: any) => (raw.fasting.minTargetMinutes = 20000)],
    ['fasting warning age out of range', (raw: any) => (raw.fasting.warningAge = 12)],
    ['fasting plan count changed', (raw: any) => raw.fasting.plans.pop()],
    ['recipe time bounds inverted', (raw: any) => (raw.recipe.minTotalMinutes = 2000)],
    ['recipe step limit zero', (raw: any) => (raw.recipe.maxSteps = 0)],
    ['recipe timer limit above bound', (raw: any) => (raw.recipe.maxTimerSeconds = 200000)],
    ['recipe unknown key', (raw: any) => (raw.recipe.surprise = true)],
  ])('rejects %s', (_label, change) => {
    expect(() => parseNutritionRules(mutate(change))).toThrow();
  });
});
