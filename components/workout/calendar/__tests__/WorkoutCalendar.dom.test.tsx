/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import WorkoutCalendarScreen from '@/app/app/workout/calendar';
import { RestDayService } from '@/database/services/RestDayService';
import { useConsistencyGoalHistory } from '@/hooks/useConsistencyGoals';
import { useRestDays } from '@/hooks/useRestDays';
import { useTrainingWorkouts } from '@/hooks/useTrainingProfile';

const mockPush = jest.fn();
let mockToday = new Date(2026, 11, 31).getTime();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('react-i18next', () => {
  const messages: Record<string, string> = {
    'profileHome.streak': 'Streak',
    'profileHome.calendarGoal': 'Goal',
    'profileHome.calendarNoGoal': 'No goal',
    'profileHome.calendarTrained': 'Workout',
    'profileHome.calendarRest': 'Rest',
    'profileHome.calendarSport': 'Sport',
    'profileHome.calendarMarkRest': 'Mark a rest day',
    'profileHome.calendarRemoveRest': 'Remove rest day',
    'profileHome.calendarLogPast': 'Log a past workout',
    'profileHome.calendarNoWorkouts': 'No workouts this day',
    'profileHome.calendarRestSaveFailed': 'Could not save the rest day. Try again.',
    'profileHome.calendarLoadFailed': 'Could not load the calendar.',
    'profileHome.calendar': 'Calendar',
    'profileHome.olderMonths': 'See earlier months',
    'monthReport.unnamedWorkout': 'Workout',
    'workoutSession.kg': 'kg',
    'workoutSession.lb': 'lb',
    'trainingFlow.duration.seconds': '{{seconds}} s',
    'trainingFlow.duration.minutes': '{{minutes}} min',
    'trainingFlow.duration.minutesSeconds': '{{minutes}} min {{seconds}} s',
    'trainingFlow.duration.hoursMinutes': '{{hours}} h {{minutes}} min',
  };
  const fill = (template: string, options?: Record<string, unknown>) => {
    let text = template;
    for (const [name, value] of Object.entries(options ?? {})) {
      text = text.replaceAll(`{{${name}}}`, String(value));
    }
    return text;
  };
  return {
    useTranslation: () => ({
      t: (key: string, options?: Record<string, unknown>) => {
        const count = Number(options?.count ?? 0);
        if (key === 'profileHome.calendarStreakWeeks') {
          return `${count} ${count === 1 ? 'week' : 'weeks'}`;
        }
        if (key === 'profileHome.calendarGoalSessions') {
          return `${count} ${count === 1 ? 'workout' : 'workouts'}`;
        }
        if (key === 'profileHome.trainedDay') {
          return `${String(options?.date)}: ${count} ${count === 1 ? 'workout' : 'workouts'}`;
        }
        return fill(messages[key] ?? key, options);
      },
      i18n: { language: 'en-US' },
    }),
  };
});
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: {
      accent: { primary: '#111111' },
      text: { primary: '#111111', secondary: '#666666', tertiary: '#999999' },
      background: { primary: '#ffffff', card: '#ffffff', ink10: '#eeeeee', tint: '#eeeeee' },
      status: { info: '#0000ff', green: '#00aa00', error: '#ff0000' },
      border: { default: '#cccccc', light: '#dddddd' },
    },
    iconSize: { xs: 12, sm: 16, md: 20, lg: 24, xl: 28, '5xl': 48 },
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').es,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (v: number) => String(v),
    locale: 'es-ES',
  }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => mockToday,
}));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: () => ({ isLocked: () => false }) }));
jest.mock('@/hooks/useTrainingProfile', () => ({ useTrainingWorkouts: jest.fn() }));
jest.mock('@/hooks/useRestDays', () => ({ useRestDays: jest.fn() }));
jest.mock('@/hooks/useConsistencyGoals', () => ({ useConsistencyGoalHistory: jest.fn() }));
jest.mock('@/database/services/RestDayService', () => ({
  RestDayService: { markRestDay: jest.fn(), unmarkRestDay: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({ ScreenHeader: () => null }));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({ label, onPress }: any) => <button onClick={onPress}>{label}</button>,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress, loading, testID }: any) => (
    <button
      type="button"
      data-testid={testID}
      data-loading={loading ? 'true' : 'false'}
      onClick={onPress}
    >
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ description, onButtonPress }: any) => (
    <div data-testid="error-state">
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        retry
      </button>
    </div>
  ),
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: ({ workoutId }: any) => <div data-testid="detail">{workoutId}</div>,
}));
jest.mock('@/components/modals/GoalsManagementModal', () => ({
  __esModule: true,
  default: ({ visible, tab, onClose }: any) =>
    visible ? (
      <div data-testid="goals-modal" data-tab={tab}>
        <button type="button" onClick={onClose}>
          close-goals
        </button>
      </div>
    ) : null,
}));

const workout = (id: string, month: number, date: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `name-${id}`,
  day: new Date(2026, month, date).getTime(),
  startedAt: new Date(2026, month, date, 18).getTime(),
  completedAt: new Date(2026, month, date, 18, 40).getTime(),
  durationMinutes: 40,
  volumeKg: 0,
  type: 'strength',
  activity: null,
  distanceM: null,
  ...extra,
});

const ok = <T,>(data: T) => ({ data, isLoading: false, failed: false, retry: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  mockToday = new Date(2026, 11, 31).getTime();
  jest
    .mocked(useTrainingWorkouts)
    .mockReturnValue(
      ok([workout('one', 11, 2), workout('two', 11, 9), workout('three', 11, 9)]) as never
    );
  jest.mocked(useRestDays).mockReturnValue(ok<number[]>([]) as never);
  jest.mocked(useConsistencyGoalHistory).mockReturnValue(ok([]) as never);
  jest.mocked(RestDayService.markRestDay).mockResolvedValue({} as never);
  jest.mocked(RestDayService.unmarkRestDay).mockResolvedValue(undefined);
});

it('opens the workout of a trained day from the day detail', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-02'));
  expect(screen.getByTestId('calendar-workout-one').textContent).toContain('name-one');

  fireEvent.click(screen.getByTestId('calendar-workout-one'));
  expect(screen.getByTestId('detail').textContent).toBe('one');
});

it('lists every workout of a day in the day detail and opens the chosen one', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-09'));

  expect(screen.getByText('name-two')).toBeTruthy();
  expect(screen.getByText('name-three')).toBeTruthy();
  expect(screen.queryByTestId('detail')).toBeNull();
  fireEvent.click(screen.getByTestId('calendar-workout-three'));
  expect(screen.getByTestId('detail').textContent).toBe('three');
});

it('draws each week as a row of seven cells with capital weekday letters and 1 December under Tuesday', () => {
  render(<WorkoutCalendarScreen />);

  const month = screen.getByTestId('calendar-month-2026-12');
  const header = month.children[1] as HTMLElement;
  const grid = month.children[2] as HTMLElement;
  const letters = Array.from(header.children).map((cell) => cell.textContent);
  expect(letters).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
  expect(grid.children.length).toBeGreaterThan(1);
  for (const week of Array.from(grid.children)) {
    expect(week.children).toHaveLength(7);
  }

  const tuesdayIndex = letters.indexOf('M');
  expect(tuesdayIndex).toBe(1);
  const firstWeek = grid.children[0] as HTMLElement;
  expect(firstWeek.children[tuesdayIndex].textContent).toBe('1');
});

it('shows the streak of weeks that met the goal and the goal on top', () => {
  jest
    .mocked(useTrainingWorkouts)
    .mockReturnValue(
      ok([
        workout('a', 11, 29),
        workout('b', 11, 30),
        workout('c', 11, 22),
        workout('d', 11, 23),
        workout('e', 11, 15),
      ]) as never
    );
  jest.mocked(useConsistencyGoalHistory).mockReturnValue(
    ok([
      {
        targetSessionsPerWeek: 2,
        createdAt: new Date(2026, 11, 1).getTime(),
        effectiveUntil: null,
      },
    ]) as never
  );
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-streak').textContent).toContain('2 weeks');
  expect(screen.getByTestId('calendar-goal').textContent).toContain('2 workouts');
});

it('shows no goal when there is no weekly goal, and keeps the streak on at least one workout', () => {
  jest
    .mocked(useTrainingWorkouts)
    .mockReturnValue(ok([workout('a', 11, 29), workout('b', 11, 22)]) as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-goal').textContent).toContain('No goal');
  expect(screen.getByTestId('calendar-streak').textContent).toContain('2 weeks');
});

it('opens where the weekly goal is set from the goal figure when there is no goal', () => {
  render(<WorkoutCalendarScreen />);

  const goal = screen.getByTestId('calendar-goal');
  expect(goal.getAttribute('role')).toBe('button');
  fireEvent.click(goal);

  expect(screen.getByTestId('goals-modal').getAttribute('data-tab')).toBe('fitness');
  fireEvent.click(screen.getByText('close-goals'));
  expect(screen.queryByTestId('goals-modal')).toBeNull();
});

it('keeps the goal figure as plain text when a weekly goal exists', () => {
  jest.mocked(useConsistencyGoalHistory).mockReturnValue(
    ok([
      {
        targetSessionsPerWeek: 2,
        createdAt: new Date(2026, 11, 1).getTime(),
        effectiveUntil: null,
      },
    ]) as never
  );
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-goal').getAttribute('role')).toBeNull();
  expect(screen.getByTestId('calendar-goal').textContent).toContain('2 workouts');
});

it('shows duration and volume of a strength workout in the day detail', () => {
  jest
    .mocked(useTrainingWorkouts)
    .mockReturnValue(
      ok([
        workout('one', 11, 15, { name: 'Empuje A', durationMinutes: 62, volumeKg: 4320 }),
      ]) as never
    );
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-15'));

  const row = screen.getByTestId('calendar-workout-one');
  expect(row.textContent).toContain('Empuje A');
  expect(row.textContent).toContain('1 h 2 min');
  expect(row.textContent).toMatch(/4[.,]320/);
  expect(row.textContent).toContain('kg');
});

it('lists a cardio activity with its time and distance in the day detail', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue(
    ok([
      workout('walk', 11, 9, {
        name: 'Caminar',
        type: 'cardio',
        activity: 'walk',
        distanceM: 3000,
      }),
      workout('lift', 11, 9, { type: 'strength' }),
    ]) as never
  );
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-09'));

  const row = screen.getByTestId('calendar-workout-walk');
  expect(row.textContent).toContain('Caminar');
  expect(row.textContent).toContain('3');
  expect(row.textContent).toContain('km');
  expect(screen.getByTestId('calendar-sport-2026-12-09')).toBeTruthy();
});

it('marks rest days, hides the rest mark when a workout wins, and shows sports with their own mark', () => {
  jest
    .mocked(useTrainingWorkouts)
    .mockReturnValue(
      ok([
        workout('lift', 11, 9, { type: 'strength' }),
        workout('walk', 11, 5, { type: 'cardio', activity: 'walk' }),
      ]) as never
    );
  const restDays = [
    new Date(2026, 11, 6).getTime(),
    new Date(2026, 11, 9).getTime(),
    new Date(2026, 11, 20).getTime(),
  ];
  jest.mocked(useRestDays).mockReturnValue(ok(restDays) as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-rest-2026-12-06')).toBeTruthy();
  expect(screen.getByTestId('calendar-rest-2026-12-20')).toBeTruthy();
  expect(screen.queryByTestId('calendar-rest-2026-12-09')).toBeNull();
  expect(screen.getByTestId('calendar-trained-2026-12-09')).toBeTruthy();
  expect(screen.getByTestId('calendar-sport-2026-12-05')).toBeTruthy();
  expect(screen.getByTestId('calendar-streak').textContent).toContain('0 weeks');

  fireEvent.click(screen.getByTestId('calendar-day-2026-12-09'));
  expect(screen.getByTestId('calendar-rest-toggle').textContent).toBe('Remove rest day');
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-07'));
  expect(screen.getByTestId('calendar-rest-toggle').textContent).toBe('Mark a rest day');
});

it('marks and unmarks the selected day as rest, including future days', async () => {
  mockToday = new Date(2026, 11, 10).getTime();
  const restDays = [new Date(2026, 11, 20).getTime()];
  jest.mocked(useRestDays).mockReturnValue(ok(restDays) as never);
  render(<WorkoutCalendarScreen />);

  fireEvent.click(screen.getByTestId('calendar-day-2026-12-20'));
  expect(screen.queryByTestId('calendar-log-past')).toBeNull();
  expect(screen.getByTestId('calendar-rest-toggle').textContent).toBe('Remove rest day');
  fireEvent.click(screen.getByTestId('calendar-rest-toggle'));
  await waitFor(() =>
    expect(RestDayService.unmarkRestDay).toHaveBeenCalledWith(new Date(2026, 11, 20).getTime())
  );

  fireEvent.click(screen.getByTestId('calendar-day-2026-12-21'));
  expect(screen.getByTestId('calendar-rest-toggle').textContent).toBe('Mark a rest day');
  expect(screen.queryByTestId('calendar-log-past')).toBeNull();
  fireEvent.click(screen.getByTestId('calendar-rest-toggle'));
  await waitFor(() =>
    expect(RestDayService.markRestDay).toHaveBeenCalledWith(new Date(2026, 11, 21).getTime())
  );
});

it('shows an error when saving the rest day fails', async () => {
  mockToday = new Date(2026, 11, 10).getTime();
  jest.mocked(RestDayService.markRestDay).mockRejectedValueOnce(new Error('nope'));
  render(<WorkoutCalendarScreen />);

  fireEvent.click(screen.getByTestId('calendar-rest-toggle'));
  expect(await screen.findByText('Could not save the rest day. Try again.')).toBeTruthy();
});

it('opens the past workout entry with the selected local date', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-02'));
  fireEvent.click(screen.getByTestId('calendar-log-past'));

  expect(mockPush).toHaveBeenCalledWith('/app/workout/past-workout?date=2026-12-02');
});

it('shows the empty day message and still lets an empty day be marked or filled', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-03'));

  expect(screen.getByTestId('calendar-day-empty').textContent).toBe('No workouts this day');
  expect(screen.getByTestId('calendar-log-past')).toBeTruthy();
  expect(screen.getByTestId('calendar-rest-toggle')).toBeTruthy();
});

it('offers older months while there are any and every day can be selected', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue(ok([workout('old', 4, 1)]) as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-day-2026-12-01')).toBeTruthy();
  expect(screen.queryByTestId('calendar-month-2026-05')).toBeNull();
  fireEvent.click(screen.getByText('See earlier months'));
  expect(screen.getByTestId('calendar-month-2026-05')).toBeTruthy();
});

it('shows a loading state while data is read', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [],
    isLoading: true,
    failed: false,
    retry: jest.fn(),
  } as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-loading')).toBeTruthy();
});

it('shows an error state with retry when any calendar read fails', () => {
  const retryWorkouts = jest.fn();
  const retryRest = jest.fn();
  const retryGoals = jest.fn();
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [],
    isLoading: false,
    failed: true,
    retry: retryWorkouts,
  } as never);
  jest.mocked(useRestDays).mockReturnValue({
    data: [],
    isLoading: false,
    failed: false,
    retry: retryRest,
  } as never);
  jest.mocked(useConsistencyGoalHistory).mockReturnValue({
    data: [],
    isLoading: false,
    failed: false,
    retry: retryGoals,
  } as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.getByTestId('calendar-error')).toBeTruthy();
  fireEvent.click(screen.getByText('retry'));
  expect(retryWorkouts).toHaveBeenCalled();
  expect(retryRest).toHaveBeenCalled();
  expect(retryGoals).toHaveBeenCalled();
});
