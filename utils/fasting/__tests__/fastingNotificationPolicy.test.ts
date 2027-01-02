import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
  planFastingTargetNotification,
} from '@/utils/notificationPolicy';

const prefs = (patch: Partial<NotificationPreferences> = {}): NotificationPreferences => ({
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  ...patch,
});

const NOW = new Date(2026, 9, 14, 10, 0, 0);
const STARTED = new Date(2026, 9, 14, 9, 0, 0).getTime();

describe('planFastingTargetNotification', () => {
  it('schedules the single notification at the target time', () => {
    expect(
      planFastingTargetNotification({
        startedAt: STARTED,
        targetMinutes: 16 * 60,
        prefs: prefs(),
        now: NOW,
      })
    ).toEqual(new Date(STARTED + 16 * 60 * 60_000));
  });

  it('skips a target that already passed or is not valid', () => {
    expect(
      planFastingTargetNotification({
        startedAt: STARTED - 2 * 60 * 60_000,
        targetMinutes: 60,
        prefs: prefs(),
        now: NOW,
      })
    ).toBeNull();
    expect(
      planFastingTargetNotification({
        startedAt: NOW.getTime(),
        targetMinutes: 0,
        prefs: prefs(),
        now: NOW,
      })
    ).toBeNull();
  });

  it('respects quiet hours and pause', () => {
    const startedEvening = new Date(2026, 9, 14, 12, 0, 0).getTime();
    const quiet = prefs({ quietHoursEnabled: true, quietStart: '22:00', quietEnd: '07:00' });
    expect(
      planFastingTargetNotification({
        startedAt: startedEvening,
        targetMinutes: 12 * 60,
        prefs: quiet,
        now: NOW,
      })
    ).toBeNull();

    const target = startedEvening + 12 * 60 * 60_000;
    expect(
      planFastingTargetNotification({
        startedAt: startedEvening,
        targetMinutes: 12 * 60,
        prefs: prefs({ pausedUntil: target + 1000 }),
        now: NOW,
      })
    ).toBeNull();
    expect(
      planFastingTargetNotification({
        startedAt: startedEvening,
        targetMinutes: 12 * 60,
        prefs: prefs({ pausedUntil: target - 1000 }),
        now: NOW,
      })
    ).toEqual(new Date(target));
  });
});
