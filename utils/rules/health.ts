import { z } from 'zod';

import rawHealthRules from '@/data/rules/health.json';

const limit = z
  .strictObject({
    min: z.number().gt(0),
    max: z.number().gt(0),
  })
  .refine((bounds) => bounds.min < bounds.max, {
    message: 'a limit must have a minimum below its maximum',
  });

const healthRulesSchema = z.strictObject({
  glucoseMgdlPerMmol: z.number().min(18).max(18.1),
  typingMistakes: z.strictObject({
    systolic: limit,
    diastolic: limit,
    glucoseMgDl: limit,
    pulse: limit,
  }),
  noteMaxLength: z.number().int().min(50).max(2000),
  cardChartPoints: z.number().int().min(2).max(30),
  historyChartPoints: z.number().int().min(5).max(200),
  healthConnectLookbackDays: z.number().int().min(1).max(365),
});

export type HealthRules = z.infer<typeof healthRulesSchema>;

export function parseHealthRules(input: unknown): HealthRules {
  return healthRulesSchema.parse(input);
}

export const healthRules = parseHealthRules(rawHealthRules);
