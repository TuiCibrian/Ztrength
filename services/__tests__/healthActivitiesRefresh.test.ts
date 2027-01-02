const mockSyncHealthActivities = jest.fn();
const mockIsEnabled = jest.fn(async () => true);

jest.mock('@/services/healthActivitiesSync', () => ({
  isHealthActivitiesEnabled: () => mockIsEnabled(),
  syncHealthActivities: (...args: unknown[]) => mockSyncHealthActivities(...args),
}));

function loadModule(): typeof import('../healthActivitiesRefresh') {
  let mod!: typeof import('../healthActivitiesRefresh');
  jest.isolateModules(() => {
    mod = require('../healthActivitiesRefresh');
  });
  return mod;
}

describe('refreshHealthActivitiesIfStale', () => {
  beforeEach(() => {
    mockSyncHealthActivities.mockReset();
    mockSyncHealthActivities.mockResolvedValue({ pending: [], logged: [] });
    mockIsEnabled.mockReset();
    mockIsEnabled.mockResolvedValue(true);
  });

  it('syncs on the first call', async () => {
    const { refreshHealthActivitiesIfStale } = loadModule();

    await refreshHealthActivitiesIfStale(1_000);

    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(1);
    expect(mockSyncHealthActivities).toHaveBeenCalledWith({ now: 1_000 });
  });

  it('skips a second call inside the refresh interval', async () => {
    const { refreshHealthActivitiesIfStale, HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS } = loadModule();

    await refreshHealthActivitiesIfStale(1_000);
    await refreshHealthActivitiesIfStale(1_000 + HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS - 1);

    expect(HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS).toBe(15 * 60 * 1000);
    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(1);
  });

  it('syncs again once the interval has elapsed', async () => {
    const { refreshHealthActivitiesIfStale, HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS } = loadModule();

    await refreshHealthActivitiesIfStale(1_000);
    await refreshHealthActivitiesIfStale(1_000 + HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS);

    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(2);
  });

  it('does nothing while bringing activities is off, and reads as soon as it is turned on', async () => {
    const { refreshHealthActivitiesIfStale, HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS } = loadModule();
    mockIsEnabled.mockResolvedValueOnce(false);

    await refreshHealthActivitiesIfStale(1_000);
    expect(mockSyncHealthActivities).not.toHaveBeenCalled();

    await refreshHealthActivitiesIfStale(1_000 + HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS);
    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(1);
  });

  it('retries immediately after a failed sync', async () => {
    const { refreshHealthActivitiesIfStale } = loadModule();
    mockSyncHealthActivities.mockRejectedValueOnce(new Error('read failed'));

    await refreshHealthActivitiesIfStale(1_000);
    await refreshHealthActivitiesIfStale(2_000);

    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(2);
  });

  it('swallows a sync rejection rather than blocking start', async () => {
    const { refreshHealthActivitiesIfStale } = loadModule();
    mockSyncHealthActivities.mockRejectedValueOnce(new Error('read failed'));

    await expect(refreshHealthActivitiesIfStale(1_000)).resolves.toBeUndefined();
  });

  it('swallows a failure reading the setting', async () => {
    const { refreshHealthActivitiesIfStale } = loadModule();
    mockIsEnabled.mockRejectedValueOnce(new Error('database locked'));

    await expect(refreshHealthActivitiesIfStale(1_000)).resolves.toBeUndefined();
    expect(mockSyncHealthActivities).not.toHaveBeenCalled();
  });

  it('shares one in-flight sync between concurrent callers', async () => {
    const { refreshHealthActivitiesIfStale } = loadModule();
    let release: () => void = () => {};
    mockSyncHealthActivities.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        release = () => resolve();
      })
    );

    const first = refreshHealthActivitiesIfStale(1_000);
    const second = refreshHealthActivitiesIfStale(1_000);

    release();
    await Promise.all([first, second]);

    expect(mockSyncHealthActivities).toHaveBeenCalledTimes(1);
  });
});
