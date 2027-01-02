import * as iosReadings from '@/services/healthReadings.ios';
import * as webReadings from '@/services/healthReadings.web';

const RANGE = { startTime: 1_000, endTime: 2_000 };

describe.each([
  ['iOS', iosReadings],
  ['web', webReadings],
] as const)('%s health reading stub', (_platform, readings) => {
  it('reports no readings as supported and never grants opt-in', async () => {
    expect(readings.isHealthReadingSupported()).toBe(false);
    await expect(readings.requestHealthReadingPermission('glucose')).resolves.toBe(false);
    await expect(readings.readHealthReadings('glucose', RANGE)).resolves.toEqual([]);
  });
});
