import rawJson from '@/data/rules/training.json';
import { parseTrainingRules, trainingRules } from '@/utils/rules/training';

const clone = () => structuredClone(rawJson) as typeof rawJson;

describe('monthReport rules', () => {
  it('offers the finished month from day 1 to day 7', () => {
    expect(trainingRules.monthReport).toEqual({ offerLastDay: 7 });
  });

  it.each<[string, (raw: ReturnType<typeof clone>) => void]>([
    [
      'offerLastDay 0',
      (raw) => {
        raw.monthReport.offerLastDay = 0;
      },
    ],
    [
      'offerLastDay 32',
      (raw) => {
        raw.monthReport.offerLastDay = 32;
      },
    ],
    [
      'offerLastDay fractional',
      (raw) => {
        raw.monthReport.offerLastDay = 3.5;
      },
    ],
    [
      'unknown key inside monthReport',
      (raw) => {
        (raw.monthReport as Record<string, unknown>).extra = 1;
      },
    ],
  ])('rejects %s', (_name, mutate) => {
    const raw = clone();
    mutate(raw);
    expect(() => parseTrainingRules(raw)).toThrow();
  });
});
