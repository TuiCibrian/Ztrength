import { sumWaterMl, waterTotalMl, weeklyAverageMl } from '@/utils/water/weeklyAverage';

describe('water weekly average', () => {
  it('averages every day including days without water', () => {
    expect(weeklyAverageMl([2000, 0, 1000, 1000])).toBe(1000);
    expect(weeklyAverageMl([0, 0, 0, 0, 0, 0, 700])).toBe(100);
  });

  it('returns zero without days and ignores nonsense amounts', () => {
    expect(weeklyAverageMl([])).toBe(0);
    expect(weeklyAverageMl([Number.NaN, 2000])).toBe(2000);
    expect(weeklyAverageMl([-500, 1000])).toBe(500);
  });

  it('sums logged amounts', () => {
    expect(sumWaterMl([250, 500, 250])).toBe(1000);
    expect(waterTotalMl([{ amountMl: 250 }, { amountMl: 750 }])).toBe(1000);
  });
});
