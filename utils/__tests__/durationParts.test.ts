import { durationParts } from '../durationParts';

describe('durationParts', () => {
  it.each([
    [45, 'seconds', 0, 0, 45],
    [120, 'minutes', 0, 2, 0],
    [90, 'minutesSeconds', 0, 1, 30],
    [3900, 'hoursMinutes', 1, 5, 0],
  ])('splits %d seconds', (total, shape, hours, minutes, seconds) => {
    expect(durationParts(total)).toEqual({ shape, hours, minutes, seconds });
  });

  it('drops the seconds of a running clock once it passes a minute', () => {
    expect(durationParts(750, { coarse: true }).shape).toBe('minutes');
    expect(durationParts(50, { coarse: true }).shape).toBe('seconds');
  });

  it('never goes below zero', () => {
    expect(durationParts(-5)).toEqual({ shape: 'seconds', hours: 0, minutes: 0, seconds: 0 });
  });
});
