import {
  activeWorkoutClock,
  calendarWeekBounds,
  DEFAULT_NOTIFICATION_PREFERENCES,
  isInQuietHours,
  isSuppressed,
  type NotificationPreferences,
  parseNotificationPreferences,
  planNutritionOverview,
  planWaterReminders,
  planWorkoutReminders,
  weeklyGoalNoticeDate,
  weeklyGoalRemaining,
} from '@/utils/notificationPolicy';

const prefs = (patch: Partial<NotificationPreferences> = {}): NotificationPreferences => ({
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  ...patch,
});

const NOW = new Date(2026, 9, 14, 10, 0, 0);

describe('parseNotificationPreferences', () => {
  it('falls back to defaults for empty, broken or non-object input', () => {
    expect(parseNotificationPreferences('')).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(parseNotificationPreferences('{nope')).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(parseNotificationPreferences('[1]')).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('keeps valid fields and drops each invalid one individually', () => {
    const parsed = parseNotificationPreferences(
      JSON.stringify({
        quietHoursEnabled: true,
        quietStart: '25:00',
        quietEnd: '06:30',
        reminderLeadMinutes: 45,
        accountability: 'gentle',
        pausedUntil: 'tomorrow',
      })
    );

    expect(parsed.quietHoursEnabled).toBe(true);
    expect(parsed.quietStart).toBe('22:00');
    expect(parsed.quietEnd).toBe('06:30');
    expect(parsed.reminderLeadMinutes).toBe(0);
    expect(parsed.accountability).toBe('gentle');
    expect(parsed.pausedUntil).toBeNull();
  });
});

describe('quiet hours and pause', () => {
  it('handles a window that crosses midnight', () => {
    const quiet = prefs({ quietHoursEnabled: true });
    expect(isInQuietHours(new Date(2026, 9, 14, 23, 0), quiet)).toBe(true);
    expect(isInQuietHours(new Date(2026, 9, 14, 6, 59), quiet)).toBe(true);
    expect(isInQuietHours(new Date(2026, 9, 14, 7, 0), quiet)).toBe(false);
    expect(isInQuietHours(new Date(2026, 9, 14, 12, 0), quiet)).toBe(false);
  });

  it('is never quiet when disabled', () => {
    expect(isInQuietHours(new Date(2026, 9, 14, 23, 0), prefs())).toBe(false);
  });

  it('suppresses everything until the pause ends', () => {
    const paused = prefs({ pausedUntil: NOW.getTime() + 3600_000 });
    expect(isSuppressed(NOW, paused)).toBe(true);
    expect(isSuppressed(new Date(NOW.getTime() + 2 * 3600_000), paused)).toBe(false);
  });
});

describe('planWorkoutReminders', () => {
  const sources = [
    { templateId: 'push', dayIndex: 2, reminderTime: '18:00' },
    { templateId: 'pull', dayIndex: 4, reminderTime: '09:00' },
  ];

  it('lays one-off reminders over the horizon, in order', () => {
    const planned = planWorkoutReminders({
      now: NOW,
      sources,
      prefs: prefs(),
      completedTemplateIdsToday: new Set(),
    });

    expect(planned.map((reminder) => reminder.templateId)).toEqual([
      'push',
      'pull',
      'push',
      'pull',
    ]);
    expect(planned[0].date).toEqual(new Date(2026, 9, 14, 18, 0));
  });

  it("skips today's reminder for a workout already finished today", () => {
    const planned = planWorkoutReminders({
      now: NOW,
      sources,
      prefs: prefs(),
      completedTemplateIdsToday: new Set(['push']),
    });

    expect(planned[0].templateId).toBe('pull');
    expect(planned.filter((reminder) => reminder.templateId === 'push')).toHaveLength(1);
  });

  it('applies the lead time and drops reminders that are already past', () => {
    const planned = planWorkoutReminders({
      now: new Date(2026, 9, 14, 17, 45),
      sources,
      prefs: prefs({ reminderLeadMinutes: 30 }),
      completedTemplateIdsToday: new Set(),
    });

    expect(planned.filter((reminder) => reminder.templateId === 'push')).toHaveLength(1);
    expect(planned.find((reminder) => reminder.templateId === 'push')?.date).toEqual(
      new Date(2026, 9, 21, 17, 30)
    );
  });

  it('drops reminders inside quiet hours and plans nothing for non-structured accountability', () => {
    const quiet = planWorkoutReminders({
      now: NOW,
      sources: [{ templateId: 'late', dayIndex: 2, reminderTime: '23:00' }],
      prefs: prefs({ quietHoursEnabled: true }),
      completedTemplateIdsToday: new Set(),
    });
    expect(quiet).toEqual([]);

    for (const accountability of ['gentle', 'flexible'] as const) {
      expect(
        planWorkoutReminders({
          now: NOW,
          sources,
          prefs: prefs({ accountability }),
          completedTemplateIdsToday: new Set(),
        })
      ).toEqual([]);
    }
  });
});

describe('weekly goal notice', () => {
  it('measures the week from Monday, Saturday or Sunday', () => {
    const monday = calendarWeekBounds(NOW, 1);
    expect(monday.start).toEqual(new Date(2026, 9, 12));
    expect(monday.end).toEqual(new Date(2026, 9, 19));
    expect(monday.daysLeft).toBe(5);

    const saturday = calendarWeekBounds(NOW, 6);
    expect(saturday.start).toEqual(new Date(2026, 9, 10));
    expect(saturday.end).toEqual(new Date(2026, 9, 17));
    expect(saturday.daysLeft).toBe(3);

    const sunday = calendarWeekBounds(NOW, 0);
    expect(sunday.start).toEqual(new Date(2026, 9, 11));
    expect(sunday.end).toEqual(new Date(2026, 9, 18));
    expect(sunday.daysLeft).toBe(4);
  });

  it('keeps only the sessions still missing from the goal', () => {
    expect(weeklyGoalRemaining(4, 0)).toBe(4);
    expect(weeklyGoalRemaining(3, 1)).toBe(2);
    expect(weeklyGoalRemaining(3, 3)).toBeNull();
    expect(weeklyGoalRemaining(3, 4)).toBeNull();
    expect(weeklyGoalRemaining(null, 0)).toBeNull();
    expect(weeklyGoalRemaining(0, 0)).toBeNull();
  });

  it('fires at 18:00 on the last day the goal can still be met', () => {
    const weekEnd = new Date(2026, 9, 19);
    expect(weeklyGoalNoticeDate(NOW, weekEnd, 3)).toEqual(new Date(2026, 9, 16, 18));
    expect(weeklyGoalNoticeDate(new Date(2026, 9, 16, 10), weekEnd, 3)).toEqual(
      new Date(2026, 9, 16, 18)
    );
    expect(weeklyGoalNoticeDate(new Date(2026, 9, 16, 19), weekEnd, 3)).toBeNull();
    expect(weeklyGoalNoticeDate(NOW, weekEnd, 4)).toEqual(new Date(2026, 9, 15, 18));
    expect(weeklyGoalNoticeDate(new Date(2026, 9, 17, 10), weekEnd, 2)).toEqual(
      new Date(2026, 9, 17, 18)
    );
    expect(weeklyGoalNoticeDate(new Date(2026, 9, 18, 10), weekEnd, 2)).toBeNull();
    expect(weeklyGoalNoticeDate(NOW, weekEnd, 7)).toBeNull();
    expect(weeklyGoalNoticeDate(NOW, weekEnd, 0)).toBeNull();
  });
});

describe('planNutritionOverview', () => {
  it('plans the coming evenings and skips a paused one', () => {
    expect(planNutritionOverview(NOW, prefs())).toHaveLength(7);

    const paused = planNutritionOverview(
      NOW,
      prefs({ pausedUntil: new Date(2026, 9, 16, 12).getTime() })
    );
    expect(paused[0]).toEqual(new Date(2026, 9, 16, 21));
    expect(paused).toHaveLength(5);
  });
});

describe('planWaterReminders', () => {
  const now = new Date(2026, 9, 14, 10, 0, 0);
  const base = {
    now,
    goalMl: 3000,
    drunkMl: 250,
    startHour: 9,
    endHour: 21,
    everyHours: 2,
    prefs: prefs(),
  };

  it('plans the remaining slots only while behind the goal', () => {
    expect(planWaterReminders(base).map((date) => date.getHours())).toEqual([
      11, 13, 15, 17, 19, 21,
    ]);

    const caughtUp = planWaterReminders({ ...base, drunkMl: 1200 });
    expect(caughtUp.map((date) => date.getHours())).toEqual([15, 17, 19, 21]);
  });

  it('plans nothing once the goal is reached or without a goal', () => {
    expect(planWaterReminders({ ...base, drunkMl: 3000 })).toEqual([]);
    expect(planWaterReminders({ ...base, goalMl: 0 })).toEqual([]);
    expect(planWaterReminders({ ...base, startHour: 21, endHour: 9 })).toEqual([]);
  });

  it('skips slots already past, quiet hours and a pause', () => {
    expect(
      planWaterReminders({ ...base, now: new Date(2026, 9, 14, 12, 0, 0) }).map((date) =>
        date.getHours()
      )
    ).toEqual([13, 15, 17, 19, 21]);

    expect(
      planWaterReminders({
        ...base,
        prefs: prefs({ quietHoursEnabled: true, quietStart: '12:00', quietEnd: '18:00' }),
      }).map((date) => date.getHours())
    ).toEqual([11, 19, 21]);

    expect(
      planWaterReminders({
        ...base,
        prefs: prefs({ pausedUntil: new Date(2026, 9, 14, 22, 0, 0).getTime() }),
      })
    ).toEqual([]);
  });
});

describe('activeWorkoutClock', () => {
  it('rounds seconds down to the update step so the text changes once per step', () => {
    expect(activeWorkoutClock(0, 12, 37, 5)).toBe('00:12:35');
    expect(activeWorkoutClock(1, 2, 59, 15)).toBe('01:02:45');
    expect(activeWorkoutClock(0, 0, 29, 30)).toBe('00:00:00');
    expect(activeWorkoutClock(0, 5, 59, 60)).toBe('00:05:00');
  });

  it('defaults to 5s and rejects unsupported intervals', () => {
    expect(DEFAULT_NOTIFICATION_PREFERENCES.activeWorkoutUpdateSeconds).toBe(5);
    expect(
      parseNotificationPreferences(JSON.stringify({ activeWorkoutUpdateSeconds: 1 }))
        .activeWorkoutUpdateSeconds
    ).toBe(5);
    expect(
      parseNotificationPreferences(JSON.stringify({ activeWorkoutUpdateSeconds: 30 }))
        .activeWorkoutUpdateSeconds
    ).toBe(30);
  });
});

describe('planWorkoutReminders context', () => {
  it("carries the plan's weekday and time so a reminder can explain itself", () => {
    const now = new Date(2026, 9, 14, 10);
    const [reminder] = planWorkoutReminders({
      now,
      sources: [{ templateId: 't1', planId: 'p1', dayIndex: 4, reminderTime: '07:30' }],
      prefs: { ...DEFAULT_NOTIFICATION_PREFERENCES, reminderLeadMinutes: 30 },
      completedTemplateIdsToday: new Set(),
    });
    expect(reminder.date).toEqual(new Date(2026, 9, 16, 7, 0));
    expect(reminder).toMatchObject({
      templateId: 't1',
      planId: 'p1',
      dayIndex: 4,
      reminderTime: '07:30',
    });
  });
});
