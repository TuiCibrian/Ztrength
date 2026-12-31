import {
  chartScale,
  downsample,
  entriesInRange,
  latestPerDay,
  monthTicks,
} from '@/utils/measurementSeries';

const record = (id: string, date: Date) => ({
  id,
  date: date.getTime(),
  timezone: null,
  updatedAt: 1,
});

describe('latestPerDay', () => {
  it('keeps the newest record of each day and remembers its siblings', () => {
    const days = latestPerDay([
      record('evening', new Date(2026, 4, 3, 20)),
      record('morning', new Date(2026, 4, 3, 7)),
      record('before', new Date(2026, 4, 1, 7)),
    ]);

    expect(days.map((day) => day.record.id)).toEqual(['evening', 'before']);
    expect(days[0].ids).toEqual(['evening', 'morning']);
  });
});

describe('chart points', () => {
  it('cuts the chosen period before anything is decrypted', () => {
    const entries = [
      { dayKey: Date.UTC(2026, 11, 1) },
      { dayKey: Date.UTC(2026, 5, 1) },
      { dayKey: Date.UTC(2024, 0, 1) },
    ];
    const today = new Date(2026, 11, 31).getTime();

    expect(entriesInRange(entries, '3m', today)).toHaveLength(1);
    expect(entriesInRange(entries, '1y', today)).toHaveLength(2);
    expect(entriesInRange(entries, 'all', today)).toHaveLength(3);
  });

  it('downsamples to the limit keeping both ends', () => {
    const items = Array.from({ length: 500 }, (_, index) => index);
    const sampled = downsample(items);

    expect(sampled).toHaveLength(60);
    expect(sampled[0]).toBe(0);
    expect(sampled[59]).toBe(499);
    expect(new Set(sampled).size).toBe(60);
  });

  it('pads the axis around the values with a whole middle tick', () => {
    const { yTicks, yDomain } = chartScale([
      { x: 0, y: 75.2 },
      { x: 10, y: 79.4 },
    ]);

    expect(yDomain[0]).toBeLessThan(75.2);
    expect(yDomain[1]).toBeGreaterThan(79.4);
    expect(Number.isInteger(yTicks[1])).toBe(true);
  });
});

describe('monthTicks', () => {
  it('marks each month once, only inside the measured days', () => {
    const ticks = monthTicks([Date.UTC(2026, 9, 2), Date.UTC(2027, 0, 1)]);

    expect(ticks.map(({ x }) => new Date(x).toISOString().slice(0, 10))).toEqual([
      '2026-11-01',
      '2026-12-01',
      '2027-01-01',
    ]);
    expect(monthTicks([Date.UTC(2026, 11, 2), Date.UTC(2026, 11, 31)])).toEqual([]);
  });
});
