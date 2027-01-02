import { resolveTheme } from '@/theme';
import { weekStreak } from '@/utils/trainingProfile';

import {
  buildLatestRoutinesWidgetSnapshot,
  buildWeeklyWorkoutsWidgetSnapshot,
  buildWidgetStartWorkoutUrl,
  buildWorkoutTodayWidgetSnapshot,
  buildWorkoutWidgetSnapshots,
  expiredLatestRoutinesWidgetSnapshot,
  expiredWeeklyWorkoutsWidgetSnapshot,
  expiredWorkoutTodayWidgetSnapshot,
  INITIAL_LATEST_ROUTINES_SNAPSHOT,
  INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
  INITIAL_WORKOUT_TODAY_SNAPSHOT,
  LATEST_ROUTINES_WIDGET_URL,
  rolloverWeeklyWorkoutsWidgetSnapshot,
  rolloverWorkoutTodayWidgetSnapshot,
  WEEKLY_WORKOUTS_WIDGET_URL,
  WORKOUT_TODAY_WIDGET_URL,
  type WorkoutWidgetInputs,
} from '../workoutWidgetsSnapshot';
import { widgetPalette } from '../widgetSnapshot';

const theme = resolveTheme('kinetic-depth');
const palette = widgetPalette(theme.colors, theme.skin);
const translate = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${String(options.count)}` : key;

const containsNull = (value: unknown): boolean =>
  value === null ||
  (typeof value === 'object' && Object.values(value as object).some((item) => containsNull(item)));

const inputs = (overrides: Partial<WorkoutWidgetInputs> = {}): WorkoutWidgetInputs => ({
  lockScopes: [],
  today: { templateId: 't1', planId: 'p1', name: 'Push A' },
  forecast: [
    { dayKey: '2026-10-17', templateId: 't2', planId: 'p2', name: 'Pull A' },
    { dayKey: '2026-10-18', templateId: '', planId: '', name: '' },
  ],
  week: { entries: [], consistencyGoals: [] },
  routines: [
    { templateId: 't1', name: 'Push A' },
    { templateId: 't2', name: 'Pull A' },
    { templateId: 't3', name: 'Leg A' },
  ],
  ...overrides,
});

const buildToday = (
  overrides: Partial<WorkoutWidgetInputs> = {},
  date = new Date(2026, 9, 16, 12)
) =>
  buildWorkoutTodayWidgetSnapshot({
    date,
    inputs: inputs(overrides),
    palette,
    translate,
  });

const buildWeek = ({
  date = new Date(2026, 9, 16, 12),
  weekStartsOn = 1 as const,
  overrides = {},
}: {
  date?: Date;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  overrides?: Partial<WorkoutWidgetInputs>;
} = {}) =>
  buildWeeklyWorkoutsWidgetSnapshot({
    date,
    inputs: inputs(overrides),
    palette,
    weekStartsOn,
    translate,
  });

const buildRoutines = (overrides: Partial<WorkoutWidgetInputs> = {}) =>
  buildLatestRoutinesWidgetSnapshot({ inputs: inputs(overrides), palette, translate });

describe('workout widget snapshots', () => {
  it('never carries a null and round-trips through JSON in every state', () => {
    const locked = buildToday({ lockScopes: ['workout'] });
    const empty = buildToday({ today: null });
    const ready = buildToday();
    const expired = expiredWorkoutTodayWidgetSnapshot(ready);
    const weekReady = buildWeek();
    const weekLocked = buildWeek({ overrides: { lockScopes: ['app'] } });
    const weekExpired = expiredWeeklyWorkoutsWidgetSnapshot(weekReady);
    const routinesReady = buildRoutines();
    const routinesEmpty = buildRoutines({ routines: [] });
    const routinesLocked = buildRoutines({ lockScopes: ['app'] });

    for (const snapshot of [
      INITIAL_WORKOUT_TODAY_SNAPSHOT,
      INITIAL_WEEKLY_WORKOUTS_SNAPSHOT,
      INITIAL_LATEST_ROUTINES_SNAPSHOT,
      locked,
      empty,
      ready,
      expired,
      weekReady,
      weekLocked,
      weekExpired,
      routinesReady,
      routinesEmpty,
      routinesLocked,
    ]) {
      expect(containsNull(snapshot)).toBe(false);
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    }
  });

  it('publishes static labels and URLs whose snapshots stay plain', () => {
    expect(buildWidgetStartWorkoutUrl('a b/c', 'p&q')).toBe(
      'com.ztrength.app://?action=start-workout&templateId=a%20b%2Fc&planId=p%26q'
    );
    expect(buildWidgetStartWorkoutUrl('t1')).toBe(
      'com.ztrength.app://?action=start-workout&templateId=t1'
    );
    expect(INITIAL_WORKOUT_TODAY_SNAPSHOT).toMatchObject({
      state: 'stale',
      url: WORKOUT_TODAY_WIDGET_URL,
    });
    expect(INITIAL_WEEKLY_WORKOUTS_SNAPSHOT).toMatchObject({
      state: 'stale',
      url: WEEKLY_WORKOUTS_WIDGET_URL,
    });
    expect(INITIAL_LATEST_ROUTINES_SNAPSHOT).toMatchObject({
      state: 'stale',
      url: LATEST_ROUTINES_WIDGET_URL,
    });
  });
});

describe('workout today snapshot', () => {
  it('shows the routine, its plan and a start URL with the encoded parameters', () => {
    const snapshot = buildToday({
      today: { templateId: 't/1', planId: 'pl 1', name: 'Push A' },
    });

    expect(snapshot).toMatchObject({
      state: 'ready',
      title: 'widgets.workouts.today.title',
      workoutName: 'Push A',
      templateId: 't/1',
      planId: 'pl 1',
      startLabel: 'startWorkout.start',
      emptyLabel: 'widgets.workouts.today.empty',
      privateLabel: 'widgets.tapToOpen',
      refreshMessage: 'widgets.refresh',
      dayChangedMessage: 'widgets.dayChanged',
      dayKey: '2026-10-16',
      days: [
        {
          dayKey: '2026-10-17',
          templateId: 't2',
          planId: 'p2',
          name: 'Pull A',
          url: buildWidgetStartWorkoutUrl('t2', 'p2'),
        },
        {
          dayKey: '2026-10-18',
          templateId: '',
          planId: '',
          name: '',
          url: WORKOUT_TODAY_WIDGET_URL,
        },
      ],
      palette,
      url: buildWidgetStartWorkoutUrl('t/1', 'pl 1'),
    });
  });

  it('has its own text when nothing is planned', () => {
    const snapshot = buildToday({ today: null });

    expect(snapshot).toMatchObject({
      state: 'empty',
      title: 'widgets.workouts.today.title',
      workoutName: '',
      templateId: '',
      planId: '',
      emptyLabel: 'widgets.workouts.today.empty',
      dayKey: '2026-10-16',
      url: WORKOUT_TODAY_WIDGET_URL,
    });
  });

  it.each([['app'], ['workout'], ['app', 'workout']] as const)(
    'hides names and figures under the %j lock',
    (lockScopes) => {
      const snapshot = buildToday({
        lockScopes,
        today: { templateId: 't1', planId: 'p1', name: 'Push A' },
      });

      expect(snapshot).toMatchObject({
        state: 'private',
        title: 'Ztrength',
        workoutName: '',
        templateId: '',
        planId: '',
        startLabel: '',
        dayKey: '',
        days: [],
        url: WORKOUT_TODAY_WIDGET_URL,
      });
      expect(snapshot.privateLabel).toBe('widgets.tapToOpen');
      expect(JSON.stringify(snapshot)).not.toContain('Push A');
      expect(JSON.stringify(snapshot)).not.toContain('Pull A');
      expect(JSON.stringify(snapshot)).not.toContain('2026-10-16');
      expect(JSON.stringify(snapshot)).not.toContain('2026-10-17');
    }
  );

  it('still shows data under locks that do not protect the workout area', () => {
    expect(buildToday({ lockScopes: ['nutrition', 'progress', 'cycle'] }).state).toBe('ready');
  });

  it('drops yesterday data on day change, keeping the day-changed text', () => {
    const ready = buildToday();
    const expired = expiredWorkoutTodayWidgetSnapshot(ready);

    expect(expired).toMatchObject({
      state: 'expired',
      title: 'widgets.workouts.today.title',
      workoutName: '',
      templateId: '',
      planId: '',
      dayKey: '',
      days: [],
      dayChangedMessage: 'widgets.dayChanged',
      url: WORKOUT_TODAY_WIDGET_URL,
    });
    expect(ready.state).toBe('ready');
    expect(expiredWorkoutTodayWidgetSnapshot(buildToday({ today: null })).state).toBe('expired');
    expect(expiredWorkoutTodayWidgetSnapshot(buildToday({ lockScopes: ['workout'] })).state).toBe(
      'private'
    );
    expect(expiredWorkoutTodayWidgetSnapshot(INITIAL_WORKOUT_TODAY_SNAPSHOT).state).toBe('stale');
  });
});

describe('weekly workouts snapshot', () => {
  const day = (month: number, date: number) => new Date(2026, month, date, 9).getTime();
  const weekEntries = [
    { id: '1', day: day(9, 12), durationMinutes: 40, volumeKg: 0 },
    { id: '2', day: day(9, 13), durationMinutes: 40, volumeKg: 0 },
    { id: '3', day: day(9, 14), durationMinutes: 40, volumeKg: 0 },
    { id: '4', day: day(9, 5), durationMinutes: 40, volumeKg: 0 },
    { id: '5', day: day(9, 7), durationMinutes: 40, volumeKg: 0 },
    { id: '6', day: day(8, 29), durationMinutes: 40, volumeKg: 0 },
  ];
  const consistencyGoals = [
    { targetSessionsPerWeek: 2, createdAt: new Date(2026, 8, 1).getTime() },
    { targetSessionsPerWeek: 3, createdAt: new Date(2026, 9, 12).getTime() },
  ];
  const date = new Date(2026, 9, 16, 12);

  it('uses the shared goal-based week streak and eight weeks relative to their goals', () => {
    const snapshot = buildWeek({
      date,
      weekStartsOn: 1,
      overrides: { week: { entries: weekEntries, consistencyGoals } },
    });
    const expectedStreak = weekStreak(weekEntries, date.getTime(), 1, { consistencyGoals });

    expect(expectedStreak).toBe(2);
    expect(snapshot).toMatchObject({
      state: 'ready',
      title: 'widgets.workouts.week.title',
      streakLabel: `profileHome.calendarStreakWeeks ${expectedStreak}`,
      streakZeroLabel: 'profileHome.calendarStreakWeeks 0',
      weekStartsOn: 1,
      dayKey: '2026-10-16',
      url: WEEKLY_WORKOUTS_WIDGET_URL,
    });
    expect(snapshot.weeks).toHaveLength(8);
    expect(snapshot.weeks.slice(5).map(({ count, fraction }) => ({ count, fraction }))).toEqual([
      { count: 1, fraction: 0.5 },
      { count: 2, fraction: 1 },
      { count: 3, fraction: 1 },
    ]);
    expect(snapshot.weeks.every((week) => week.fraction >= 0 && week.fraction <= 1)).toBe(true);
    expect(snapshot.weeks.every((week) => Number.isFinite(week.weekStart))).toBe(true);
  });

  it('follows the saved week start when grouping workouts', () => {
    const entries = [
      { id: 'sunday', day: day(9, 11), durationMinutes: 30, volumeKg: 0 },
      { id: 'monday', day: day(9, 12), durationMinutes: 30, volumeKg: 0 },
    ];
    const monday = buildWeek({
      date,
      weekStartsOn: 1,
      overrides: { week: { entries, consistencyGoals: [] } },
    });
    const sunday = buildWeek({
      date,
      weekStartsOn: 0,
      overrides: { week: { entries, consistencyGoals: [] } },
    });

    expect(monday.weeks[monday.weeks.length - 1].count).toBe(1);
    expect(monday.weeks[monday.weeks.length - 2].count).toBe(1);
    expect(sunday.weeks[sunday.weeks.length - 1].count).toBe(2);
    expect(monday.weeks[monday.weeks.length - 1].weekStart).not.toBe(
      sunday.weeks[sunday.weeks.length - 1].weekStart
    );
  });

  it('keeps the bar fractions finite when there are no workouts and no goal', () => {
    const snapshot = buildWeek({ overrides: { week: { entries: [], consistencyGoals: [] } } });

    expect(snapshot.streakLabel).toBe('profileHome.calendarStreakWeeks 0');
    expect(snapshot.weeks).toHaveLength(8);
    expect(snapshot.weeks.every(({ count, fraction }) => count === 0 && fraction === 0)).toBe(true);
  });

  it('hides names and figures under the lock and drops stale week figures on day change', () => {
    const locked = buildWeek({
      overrides: {
        lockScopes: ['workout'],
        week: { entries: weekEntries, consistencyGoals },
      },
    });
    expect(locked).toMatchObject({
      state: 'private',
      title: 'Ztrength',
      streakLabel: '',
      weeks: [],
      dayKey: '',
    });
    expect(JSON.stringify(locked)).not.toContain('profileHome');
    expect(JSON.stringify(locked)).not.toContain('"count"');

    const ready = buildWeek({ overrides: { week: { entries: weekEntries, consistencyGoals } } });
    const expired = expiredWeeklyWorkoutsWidgetSnapshot(ready);
    expect(expired).toMatchObject({
      state: 'expired',
      title: 'widgets.workouts.week.title',
      streakLabel: '',
      weeks: [],
      dayKey: '',
      dayChangedMessage: 'widgets.dayChanged',
    });
    expect(expiredWeeklyWorkoutsWidgetSnapshot(locked)).toBe(locked);
    expect(expiredWeeklyWorkoutsWidgetSnapshot(INITIAL_WEEKLY_WORKOUTS_SNAPSHOT).state).toBe(
      'stale'
    );
  });
});

describe('latest routines snapshot', () => {
  it('shows up to three routines and keeps the order given by the data', () => {
    const snapshot = buildRoutines();

    expect(snapshot).toMatchObject({
      state: 'ready',
      title: 'widgets.workouts.routines.title',
      emptyLabel: 'widgets.workouts.routines.empty',
      privateLabel: 'widgets.tapToOpen',
      refreshMessage: 'widgets.refresh',
      palette,
      url: LATEST_ROUTINES_WIDGET_URL,
    });
    expect(snapshot.routines).toEqual([
      { templateId: 't1', name: 'Push A' },
      { templateId: 't2', name: 'Pull A' },
      { templateId: 't3', name: 'Leg A' },
    ]);
  });

  it('has its own text when there are no routines', () => {
    expect(buildRoutines({ routines: [] })).toMatchObject({
      state: 'empty',
      title: 'widgets.workouts.routines.title',
      routines: [],
      emptyLabel: 'widgets.workouts.routines.empty',
    });
  });

  it('hides routine names and ids under the lock', () => {
    const snapshot = buildRoutines({ lockScopes: ['app'] });

    expect(snapshot).toMatchObject({
      state: 'private',
      title: 'Ztrength',
      routines: [],
      privateLabel: 'widgets.tapToOpen',
    });
    expect(JSON.stringify(snapshot)).not.toContain('Push A');
    expect(JSON.stringify(snapshot)).not.toContain('t1');
  });

  it('leaves the routine list snapshot unchanged on the midnight timeline entry', () => {
    const snapshot = buildRoutines();
    expect(expiredLatestRoutinesWidgetSnapshot(snapshot)).toBe(snapshot);
  });
});

describe('buildWorkoutWidgetSnapshots', () => {
  it('builds all three from one read', () => {
    const snapshots = buildWorkoutWidgetSnapshots({
      date: new Date(2026, 9, 16, 12),
      inputs: inputs(),
      palette,
      weekStartsOn: 1,
      translate,
    });

    expect(snapshots.today.state).toBe('ready');
    expect(snapshots.week.state).toBe('ready');
    expect(snapshots.routines.state).toBe('ready');
  });
});

describe('midnight rollover snapshots', () => {
  const sunday = new Date(2026, 9, 18, 12);
  const monday = new Date(2026, 9, 19, 0, 0, 30);
  const forecast = [
    { dayKey: '2026-10-20', templateId: '', planId: '', name: '' },
    { dayKey: '2026-10-19', templateId: 'pull', planId: 'plan-2', name: 'Pull A' },
    { dayKey: '2026-10-21', templateId: 'leg', planId: '', name: 'Leg A' },
  ];

  const buildSunday = (overrides: Partial<WorkoutWidgetInputs> = {}) =>
    buildWorkoutTodayWidgetSnapshot({
      date: sunday,
      inputs: inputs({ forecast, ...overrides }),
      palette,
      translate,
    });

  it('moves Today from Sunday to Monday to the Monday routine and its Start URL', () => {
    const snapshot = buildSunday();
    expect(snapshot.days.map((day) => day.dayKey)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
    ]);

    const rolled = rolloverWorkoutTodayWidgetSnapshot(snapshot, monday);
    expect(rolled).toMatchObject({
      state: 'ready',
      workoutName: 'Pull A',
      templateId: 'pull',
      planId: 'plan-2',
      dayKey: '2026-10-19',
      url: buildWidgetStartWorkoutUrl('pull', 'plan-2'),
      dayChangedMessage: 'widgets.dayChanged',
    });
    expect(rolled.days.map((day) => day.dayKey)).toEqual(['2026-10-20', '2026-10-21']);
    expect(rolloverWorkoutTodayWidgetSnapshot(rolled, monday)).toBe(rolled);

    const tuesday = rolloverWorkoutTodayWidgetSnapshot(rolled, new Date(2026, 9, 20, 0, 1));
    expect(tuesday).toMatchObject({
      state: 'empty',
      workoutName: '',
      templateId: '',
      planId: '',
      dayKey: '2026-10-20',
      url: WORKOUT_TODAY_WIDGET_URL,
    });
    expect(tuesday.days).toHaveLength(1);

    const wednesday = rolloverWorkoutTodayWidgetSnapshot(tuesday, new Date(2026, 9, 21, 0, 1));
    expect(wednesday).toMatchObject({
      state: 'ready',
      workoutName: 'Leg A',
      templateId: 'leg',
      planId: '',
      dayKey: '2026-10-21',
      url: buildWidgetStartWorkoutUrl('leg'),
    });
    expect(wednesday.days).toEqual([]);

    const past = rolloverWorkoutTodayWidgetSnapshot(wednesday, new Date(2026, 9, 22, 0, 1));
    expect(past).toMatchObject({
      state: 'expired',
      workoutName: '',
      templateId: '',
      planId: '',
      dayKey: '',
      days: [],
      dayChangedMessage: 'widgets.dayChanged',
      url: WORKOUT_TODAY_WIDGET_URL,
    });
  });

  it('rolls an empty Today into the next day routine and keeps locks private', () => {
    const empty = buildSunday({ today: null });
    expect(empty.state).toBe('empty');
    expect(rolloverWorkoutTodayWidgetSnapshot(empty, monday)).toMatchObject({
      state: 'ready',
      workoutName: 'Pull A',
      templateId: 'pull',
      planId: 'plan-2',
    });

    const locked = buildSunday({ lockScopes: ['workout'] });
    expect(locked.days).toEqual([]);
    expect(rolloverWorkoutTodayWidgetSnapshot(locked, monday)).toBe(locked);
    expect(rolloverWorkoutTodayWidgetSnapshot(INITIAL_WORKOUT_TODAY_SNAPSHOT, monday)).toBe(
      INITIAL_WORKOUT_TODAY_SNAPSHOT
    );
  });

  it('moves the weekly bars from Sunday to Monday and resets a broken streak', () => {
    const entries = [
      { id: 'a', day: new Date(2026, 9, 6, 9).getTime(), durationMinutes: 30, volumeKg: 0 },
      { id: 'b', day: new Date(2026, 9, 8, 9).getTime(), durationMinutes: 30, volumeKg: 0 },
      { id: 'c', day: new Date(2026, 9, 18, 9).getTime(), durationMinutes: 30, volumeKg: 0 },
    ];
    const snapshot = buildWeeklyWorkoutsWidgetSnapshot({
      date: sunday,
      inputs: inputs({
        week: {
          entries,
          consistencyGoals: [{ targetSessionsPerWeek: 2, createdAt: 0 }],
        },
      }),
      palette,
      weekStartsOn: 1,
      translate,
    });
    expect(snapshot.weeks[6]).toMatchObject({ count: 2, fraction: 1 });
    expect(snapshot.weeks[7]).toMatchObject({ count: 1, fraction: 0.5 });
    expect(snapshot.streakLabel).toBe('profileHome.calendarStreakWeeks 1');

    const rolled = rolloverWeeklyWorkoutsWidgetSnapshot(snapshot, monday);
    expect(rolled.dayKey).toBe('2026-10-19');
    expect(rolled.weeks).toHaveLength(8);
    expect(rolled.weeks[6]).toMatchObject({ count: 1, fraction: 0.5 });
    expect(rolled.weeks[7]).toMatchObject({
      weekStart: new Date(2026, 9, 19).getTime(),
      count: 0,
      fraction: 0,
    });
    expect(rolled.streakLabel).toBe('profileHome.calendarStreakWeeks 0');
    expect(rolloverWeeklyWorkoutsWidgetSnapshot(rolled, monday)).toBe(rolled);
  });

  it('keeps the streak when the completed week met its goal and shifts skipped weeks', () => {
    const entries = [
      { id: 'a', day: new Date(2026, 9, 13, 9).getTime(), durationMinutes: 30, volumeKg: 0 },
      { id: 'b', day: new Date(2026, 9, 14, 9).getTime(), durationMinutes: 30, volumeKg: 0 },
    ];
    const snapshot = buildWeeklyWorkoutsWidgetSnapshot({
      date: sunday,
      inputs: inputs({
        week: {
          entries,
          consistencyGoals: [{ targetSessionsPerWeek: 2, createdAt: 0 }],
        },
      }),
      palette,
      weekStartsOn: 1,
      translate,
    });
    const rolled = rolloverWeeklyWorkoutsWidgetSnapshot(snapshot, monday);
    expect(rolled.streakLabel).toBe(snapshot.streakLabel);
    expect(rolled.weeks[6]).toMatchObject({ count: 2, fraction: 1 });

    const twoWeeksLater = rolloverWeeklyWorkoutsWidgetSnapshot(
      snapshot,
      new Date(2026, 10, 2, 0, 1)
    );
    expect(twoWeeksLater.weeks[6]).toMatchObject({ count: 0, fraction: 0 });
    expect(twoWeeksLater.weeks[7]).toMatchObject({ count: 0, fraction: 0 });
    expect(twoWeeksLater.streakLabel).toBe('profileHome.calendarStreakWeeks 0');
  });

  it('keeps a Sunday week start during Sunday to Monday and leaves private weeks alone', () => {
    const snapshot = buildWeeklyWorkoutsWidgetSnapshot({
      date: sunday,
      inputs: inputs({ week: { entries: [], consistencyGoals: [] } }),
      palette,
      weekStartsOn: 0,
      translate,
    });
    expect(rolloverWeeklyWorkoutsWidgetSnapshot(snapshot, monday)).toBe(snapshot);

    const locked = buildWeeklyWorkoutsWidgetSnapshot({
      date: sunday,
      inputs: inputs({ lockScopes: ['app'] }),
      palette,
      weekStartsOn: 1,
      translate,
    });
    expect(rolloverWeeklyWorkoutsWidgetSnapshot(locked, monday)).toBe(locked);
  });
});
