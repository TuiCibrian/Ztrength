import { activityRules } from '@/utils/activityEnergy';

import { isHealthActivitiesEnabled, syncHealthActivities } from './healthActivitiesSync';

export const HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS =
  activityRules.health.refreshMinutes * 60 * 1000;

let lastSyncedAtMs = 0;
let inFlight: null | Promise<void> = null;

export function refreshHealthActivitiesIfStale(now: number = Date.now()): Promise<void> {
  if (inFlight) {
    return inFlight;
  }

  if (lastSyncedAtMs !== 0 && now - lastSyncedAtMs < HEALTH_ACTIVITIES_REFRESH_INTERVAL_MS) {
    return Promise.resolve();
  }

  inFlight = isHealthActivitiesEnabled()
    .then(async (enabled) => {
      if (!enabled) {
        return;
      }

      await syncHealthActivities({ now });
      lastSyncedAtMs = now;
    })
    .catch(() => undefined)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}
