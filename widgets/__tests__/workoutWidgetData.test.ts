import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { formatLocalCalendarDayIso, localDayStartMs } from '@/utils/calendarDate';

import { INITIAL_WIDGET_PALETTE } from '../widgetSnapshot';
import {
  loadWorkoutWidgetInputs,
  subscribeToWorkoutWidgetChanges,
  UNREADABLE_WORKOUT_WIDGET_INPUTS,
} from '../workoutWidgetData';
import {
  buildWidgetStartWorkoutUrl,
  buildWorkoutTodayWidgetSnapshot,
  rolloverWorkoutTodayWidgetSnapshot,
} from '../workoutWidgetsSnapshot';

const mockGet = database.get as jest.Mock;
const mockWithChanges = database.withChangesForTables as jest.Mock;
const mockResolvedSchedules = WorkoutPlanRepository.getResolvedSchedules as jest.Mock;
const mockUpcoming = WorkoutTodayRepository.upcoming as jest.Mock;
const mockConsistencyGoals = ExerciseGoalService.getConsistencyGoals as jest.Mock;
const mockSetting = SettingsService.get as jest.Mock;

jest.mock('@/database/database-instance', () => ({
  database: { get: jest.fn(), withChangesForTables: jest.fn() },
}));
jest.mock('@/database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: { getResolvedSchedules: jest.fn() },
}));
jest.mock('@/database/repositories/WorkoutTodayRepository', () => ({
  WorkoutTodayRepository: { upcoming: jest.fn() },
}));
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getConsistencyGoals: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

const date = new Date(2026, 9, 16, 12);
const FRIDAY_INDEX = 4;

type Template = {
  id: string;
  name: string;
  createdAt: number;
  isArchived: boolean;
  deletedAt?: number;
};
type Log = {
  id: string;
  templateId?: string;
  planId?: string;
  startedAt: number;
  completedAt?: number;
  timezone?: string;
  type?: string;
  activity?: string;
};

let templates: Template[];
let logs: Log[];

const template = (id: string, name: string, createdAt = 100, archived = false): Template => ({
  id,
  name,
  createdAt,
  isArchived: archived,
});

const log = (overrides: Partial<Log> & { id: string }): Log => ({
  templateId: 't1',
  startedAt: new Date(2026, 9, 12, 9).getTime(),
  completedAt: new Date(2026, 9, 12, 10).getTime(),
  type: 'strength',
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  templates = [template('t1', 'Push A', 300), template('t2', 'Pull A', 200)];
  logs = [];
  mockSetting.mockResolvedValue([]);
  mockResolvedSchedules.mockResolvedValue([]);
  mockUpcoming.mockResolvedValue([]);
  mockConsistencyGoals.mockResolvedValue([]);
  mockGet.mockImplementation((table: string) => ({
    query: () => ({
      fetch: async () => (table === 'workout_templates' ? templates : logs),
    }),
  }));
});

it('never reads names or figures while the workout or whole-app lock is on', async () => {
  for (const lockScopes of [['app'], ['workout'], ['app', 'workout']]) {
    jest.clearAllMocks();
    mockSetting.mockResolvedValue(lockScopes);

    await expect(loadWorkoutWidgetInputs(date)).resolves.toEqual({
      lockScopes,
      today: null,
      forecast: [],
      week: null,
      routines: null,
    });
    expect(mockSetting).toHaveBeenCalledWith(SETTINGS.appLockScopes);
    expect(mockResolvedSchedules).not.toHaveBeenCalled();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockConsistencyGoals).not.toHaveBeenCalled();
    expect(mockUpcoming).not.toHaveBeenCalled();
  }
});

it('reads data under locks that do not protect workouts', async () => {
  mockSetting.mockResolvedValue(['cycle', 'nutrition', 'progress']);
  mockResolvedSchedules.mockResolvedValue([
    { templateId: 't1', planId: 'plan-1', dayIndex: FRIDAY_INDEX, reminderTime: '08:00' },
  ]);

  await expect(loadWorkoutWidgetInputs(date)).resolves.toMatchObject({
    lockScopes: ['cycle', 'nutrition', 'progress'],
    today: { templateId: 't1', planId: 'plan-1', name: 'Push A' },
  });
});

it('takes today from the resolved schedules, skipping archived and completed routines', async () => {
  templates = [
    template('t1', 'Push A', 300),
    template('t2', 'Pull A', 200),
    template('t3', 'Archived A', 100, true),
  ];
  mockResolvedSchedules.mockResolvedValue([
    { templateId: 't3', dayIndex: FRIDAY_INDEX, reminderTime: '08:00' },
    { templateId: 't1', planId: 'plan-1', dayIndex: FRIDAY_INDEX, reminderTime: '08:00' },
    { templateId: 't2', dayIndex: 1, reminderTime: '08:00' },
  ]);
  const todayLog = {
    startedAt: new Date(2026, 9, 16, 9).getTime(),
    completedAt: new Date(2026, 9, 16, 10).getTime(),
  };
  logs = [log({ id: 'done-t1', templateId: 't1', ...todayLog })];

  const result = await loadWorkoutWidgetInputs(date);

  expect(result.today).toBeNull();
  expect(mockUpcoming).not.toHaveBeenCalledWith(date);
});

it('picks the first remaining scheduled routine for today', async () => {
  templates = [template('t1', 'Push A', 300), template('t2', 'Pull A', 200)];
  mockResolvedSchedules.mockResolvedValue([
    { templateId: 't1', planId: 'plan-1', dayIndex: FRIDAY_INDEX, reminderTime: '08:00' },
    { templateId: 't2', dayIndex: FRIDAY_INDEX, reminderTime: '08:00' },
  ]);
  logs = [
    log({
      id: 'done-t1',
      templateId: 't1',
      startedAt: new Date(2026, 9, 16, 9).getTime(),
      completedAt: new Date(2026, 9, 16, 10).getTime(),
    }),
  ];

  await expect(loadWorkoutWidgetInputs(date)).resolves.toEqual(
    expect.objectContaining({ today: { templateId: 't2', planId: '', name: 'Pull A' } })
  );
});

it('falls back to the present suggestion when nothing is scheduled today', async () => {
  mockResolvedSchedules.mockResolvedValue([
    { templateId: 't1', dayIndex: 1, reminderTime: '08:00' },
  ]);
  mockUpcoming.mockResolvedValue([
    {
      template: { id: 'done', name: 'Done today' },
      planId: undefined,
      scheduled: false,
      completedToday: true,
    },
    {
      template: { id: 'suggested', name: 'Suggestion B' },
      planId: 'plan-2',
      scheduled: false,
      completedToday: false,
    },
  ]);

  await expect(loadWorkoutWidgetInputs(date)).resolves.toMatchObject({
    today: { templateId: 'suggested', planId: 'plan-2', name: 'Suggestion B' },
  });
  expect(mockUpcoming).toHaveBeenCalledWith(date);
});

it('maps only finished strength workouts into the weekly entries', async () => {
  logs = [
    log({ id: 'strength', templateId: 't1', startedAt: new Date(2026, 9, 12, 9).getTime() }),
    log({ id: 'cardio', templateId: 't1', type: 'cardio' }),
    log({ id: 'sport', templateId: 't1', type: 'strength', activity: 'running' }),
    log({ id: 'open', templateId: 't1', completedAt: undefined }),
  ];
  mockConsistencyGoals.mockResolvedValue([{ targetSessionsPerWeek: 3, createdAt: 5 }]);

  const result = await loadWorkoutWidgetInputs(date);

  expect(result.week).toEqual({
    entries: [
      {
        id: 'strength',
        day: localDayStartMs(new Date(2026, 9, 12, 9)),
        durationMinutes: 0,
        volumeKg: 0,
      },
    ],
    consistencyGoals: [{ targetSessionsPerWeek: 3, createdAt: 5 }],
  });
});

it('lists up to three active routines by latest strength completion then creation', async () => {
  templates = [
    template('recent', 'Recent', 200),
    template('done-recently', 'Done recently', 100),
    template('done-old', 'Done long ago', 300),
    template('never', 'Never done', 400),
    template('archived', 'Archived', 500, true),
  ];
  logs = [
    log({
      id: 'a',
      templateId: 'done-recently',
      completedAt: new Date(2026, 9, 14, 10).getTime(),
    }),
    log({ id: 'b', templateId: 'done-old', completedAt: new Date(2026, 9, 10, 10).getTime() }),
    log({ id: 'cardio', templateId: 'recent', type: 'cardio', completedAt: Date.now() }),
  ];

  await expect(loadWorkoutWidgetInputs(date)).resolves.toMatchObject({
    routines: [
      { templateId: 'done-recently', name: 'Done recently' },
      { templateId: 'done-old', name: 'Done long ago' },
      { templateId: 'never', name: 'Never done' },
    ],
  });
});

it('builds an empty routine list when no active routines exist', async () => {
  templates = [];
  await expect(loadWorkoutWidgetInputs(date)).resolves.toMatchObject({ routines: [] });
});

it('subscribes to workout, routine, goal, schedule and settings changes', () => {
  const unsubscribe = jest.fn();
  const subscribe = jest.fn(() => ({ unsubscribe }));
  mockWithChanges.mockReturnValue({ subscribe });
  const listener = jest.fn();

  const stop = subscribeToWorkoutWidgetChanges(listener);

  expect(mockWithChanges).toHaveBeenCalledWith([
    'workout_logs',
    'workout_templates',
    'workout_plans',
    'workout_plan_templates',
    'schedules',
    'exercise_goals',
    'settings',
  ]);
  expect(subscribe).toHaveBeenCalledWith(listener);
  stop();
  expect(unsubscribe).toHaveBeenCalled();
});

it('exposes a private fallback for reads that fail', () => {
  expect(UNREADABLE_WORKOUT_WIDGET_INPUTS).toEqual({
    lockScopes: ['app'],
    today: null,
    forecast: [],
    week: null,
    routines: null,
  });
});

describe('workout today forecast', () => {
  const translate = (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${String(options.count)}` : key;

  it('forecasts the Sunday to Monday schedule across the week and rolls into it', async () => {
    const sunday = new Date(2026, 9, 18, 12);
    templates = [template('sun', 'Sunday A'), template('mon', 'Monday B')];
    mockResolvedSchedules.mockResolvedValue([
      { templateId: 'sun', planId: 'plan-sun', dayIndex: 6, reminderTime: '08:00' },
      { templateId: 'mon', planId: 'plan-mon', dayIndex: 0, reminderTime: '08:00' },
    ]);

    const result = await loadWorkoutWidgetInputs(sunday);
    expect(result.today).toEqual({ templateId: 'sun', planId: 'plan-sun', name: 'Sunday A' });
    expect(result.forecast).toHaveLength(7);
    expect(result.forecast[0]).toEqual({
      dayKey: '2026-10-19',
      templateId: 'mon',
      planId: 'plan-mon',
      name: 'Monday B',
    });
    expect(result.forecast[1]).toEqual({
      dayKey: '2026-10-20',
      templateId: '',
      planId: '',
      name: '',
    });
    expect(result.forecast.map((day) => day.dayKey)).toEqual([
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
    ]);

    const snapshot = buildWorkoutTodayWidgetSnapshot({
      date: sunday,
      inputs: result,
      palette: INITIAL_WIDGET_PALETTE,
      translate,
    });
    const rolled = rolloverWorkoutTodayWidgetSnapshot(snapshot, new Date(2026, 9, 19, 0, 0, 30));
    expect(rolled).toMatchObject({
      state: 'ready',
      workoutName: 'Monday B',
      templateId: 'mon',
      planId: 'plan-mon',
      dayKey: '2026-10-19',
      url: buildWidgetStartWorkoutUrl('mon', 'plan-mon'),
    });
  });

  it('keeps the same suggestion on every day of a rotating programme', async () => {
    mockUpcoming.mockResolvedValue([
      {
        template: { id: 'rot', name: 'Rotation' },
        planId: 'plan-r',
        scheduled: false,
        completedToday: false,
      },
    ]);

    const result = await loadWorkoutWidgetInputs(date);
    expect(result.forecast).toHaveLength(7);
    expect(
      result.forecast.map(({ templateId, planId, name }) => ({ templateId, planId, name }))
    ).toEqual(
      Array.from({ length: 7 }, () => ({
        templateId: 'rot',
        planId: 'plan-r',
        name: 'Rotation',
      }))
    );

    const snapshot = buildWorkoutTodayWidgetSnapshot({
      date,
      inputs: result,
      palette: INITIAL_WIDGET_PALETTE,
      translate,
    });
    const rolled = rolloverWorkoutTodayWidgetSnapshot(snapshot, new Date(2026, 9, 17, 0, 0, 30));
    expect(rolled).toMatchObject({
      state: 'ready',
      workoutName: 'Rotation',
      templateId: 'rot',
      planId: 'plan-r',
      dayKey: '2026-10-17',
      url: buildWidgetStartWorkoutUrl('rot', 'plan-r'),
    });
  });

  it('skips deleted and archived routines in the forecast instead of proposing them', async () => {
    templates = [template('live', 'Live'), template('archived', 'Archived', 100, true)];
    mockResolvedSchedules.mockResolvedValue([
      { templateId: 'deleted', dayIndex: 5, reminderTime: '08:00' },
      { templateId: 'archived', dayIndex: 5, reminderTime: '08:00' },
    ]);
    mockUpcoming.mockResolvedValue([]);

    const result = await loadWorkoutWidgetInputs(date);
    expect(result.today).toBeNull();
    expect(result.forecast.every((day) => day.templateId === '')).toBe(true);
    expect(JSON.stringify(result)).not.toContain('deleted');
    expect(JSON.stringify(result)).not.toContain('archived');
  });

  it('keeps local calendar day keys across a daylight saving change and rolls into them', async () => {
    const findDstDay = (year: number): Date => {
      for (let month = 0; month < 12; month += 1) {
        const days = new Date(year, month + 1, 0).getDate();
        for (let day = 2; day <= days; day += 1) {
          const before = new Date(year, month, day - 1, 12).getTimezoneOffset();
          const after = new Date(year, month, day, 12).getTimezoneOffset();
          if (before !== after) {
            return new Date(year, month, day);
          }
        }
      }

      throw new Error('No local daylight saving transition found');
    };

    const transition = findDstDay(2027);
    const previousDay = new Date(
      transition.getFullYear(),
      transition.getMonth(),
      transition.getDate() - 1,
      23,
      30
    );
    const transitionStart = new Date(
      transition.getFullYear(),
      transition.getMonth(),
      transition.getDate()
    );
    const previousStart = new Date(
      transition.getFullYear(),
      transition.getMonth(),
      transition.getDate() - 1
    );
    const transitionWeekday = (transition.getDay() + 6) % 7;
    const nextWeekday = (transitionWeekday + 1) % 7;
    templates = [template('dst', 'DST routine'), template('next', 'Next routine')];
    mockResolvedSchedules.mockResolvedValue([
      { templateId: 'dst', planId: 'plan-dst', dayIndex: transitionWeekday, reminderTime: '08:00' },
      { templateId: 'next', planId: 'plan-next', dayIndex: nextWeekday, reminderTime: '08:00' },
    ]);
    mockUpcoming.mockResolvedValue([]);

    expect(transitionStart.getTime() - previousStart.getTime()).toBe(24 * 60 * 60 * 1000);
    const dayAfterTransitionStart = new Date(
      transition.getFullYear(),
      transition.getMonth(),
      transition.getDate() + 1
    );
    expect(dayAfterTransitionStart.getTime() - transitionStart.getTime()).not.toBe(
      24 * 60 * 60 * 1000
    );
    const result = await loadWorkoutWidgetInputs(previousDay);
    expect(result.forecast[0]).toEqual({
      dayKey: formatLocalCalendarDayIso(transition),
      templateId: 'dst',
      planId: 'plan-dst',
      name: 'DST routine',
    });
    expect(result.forecast[1]).toEqual({
      dayKey: formatLocalCalendarDayIso(
        new Date(transition.getFullYear(), transition.getMonth(), transition.getDate() + 1)
      ),
      templateId: 'next',
      planId: 'plan-next',
      name: 'Next routine',
    });
    expect(result.forecast.map((day) => day.dayKey)).toEqual(
      Array.from({ length: 7 }, (_, index) =>
        formatLocalCalendarDayIso(
          new Date(transition.getFullYear(), transition.getMonth(), transition.getDate() + index)
        )
      )
    );

    const snapshot = buildWorkoutTodayWidgetSnapshot({
      date: previousDay,
      inputs: result,
      palette: INITIAL_WIDGET_PALETTE,
      translate,
    });
    const rolled = rolloverWorkoutTodayWidgetSnapshot(
      snapshot,
      new Date(transitionStart.getTime() + 30_000)
    );
    expect(rolled).toMatchObject({
      state: 'ready',
      workoutName: 'DST routine',
      templateId: 'dst',
      planId: 'plan-dst',
      dayKey: formatLocalCalendarDayIso(transition),
    });
  });
});
