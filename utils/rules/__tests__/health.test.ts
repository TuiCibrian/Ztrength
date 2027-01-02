import { parseHealthRules } from '@/utils/rules/health';
import rawHealthRules from '@/data/rules/health.json';

describe('health rules', () => {
  it('parses the product bounds and the glucose factor', () => {
    const rules = parseHealthRules(rawHealthRules);

    expect(rules.glucoseMgdlPerMmol).toBe(18.0156);
    expect(rules.typingMistakes.systolic).toEqual({ min: 50, max: 300 });
    expect(rules.typingMistakes.diastolic).toEqual({ min: 30, max: 200 });
    expect(rules.typingMistakes.glucoseMgDl).toEqual({ min: 20, max: 800 });
    expect(rules.typingMistakes.pulse).toEqual({ min: 25, max: 250 });
    expect(rules.noteMaxLength).toBe(300);
    expect(rules.cardChartPoints).toBe(7);
    expect(rules.historyChartPoints).toBe(30);
    expect(rules.healthConnectLookbackDays).toBe(30);
  });

  it('rejects unordered mistake limits and unknown fields', () => {
    const input = structuredClone(rawHealthRules);
    input.typingMistakes.systolic = { min: 300, max: 50 };

    expect(() => parseHealthRules(input)).toThrow();

    const extra = { ...rawHealthRules, extraField: true };
    expect(() => parseHealthRules(extra)).toThrow();
  });

  it('rejects a locked glucose factor', () => {
    expect(() => parseHealthRules({ ...rawHealthRules, glucoseMgdlPerMmol: 20 })).toThrow();
  });
});
