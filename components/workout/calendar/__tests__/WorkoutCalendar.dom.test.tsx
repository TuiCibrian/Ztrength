/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import WorkoutCalendarScreen from '@/app/app/workout/calendar';
import { useTrainingWorkouts } from '@/hooks/useTrainingProfile';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en-US' } }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: { primary: '#000000' } } }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').es,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (v: number) => String(v), locale: 'es-ES' }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 11, 31).getTime(),
}));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: () => ({ isLocked: () => false }) }));
jest.mock('@/hooks/useTrainingProfile', () => ({ useTrainingWorkouts: jest.fn() }));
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
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({ visible, items }: any) =>
    visible ? (
      <div>
        {items.map((item: any) => (
          <button key={item.title} onClick={item.onPress} data-description={item.description}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: ({ workoutId }: any) => <div data-testid="detail">{workoutId}</div>,
}));

const workout = (id: string, month: number, date: number) => ({
  id,
  name: `name-${id}`,
  day: new Date(2026, month, date).getTime(),
  startedAt: new Date(2026, month, date, 18).getTime(),
  durationMinutes: 40,
  volumeKg: 0,
});

beforeEach(() => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [workout('one', 11, 2), workout('two', 11, 9), workout('three', 11, 9)],
    isLoading: false,
  } as never);
});

it('opens the workout of a trained day', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-02'));

  expect(screen.getByTestId('detail').textContent).toBe('one');
});

it('asks which workout when a day has several', () => {
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-09'));

  expect(screen.queryByTestId('detail')).toBeNull();
  fireEvent.click(screen.getByText('name-three'));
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

it('lists a cardio activity with its time and distance in the day panel', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [
      {
        ...workout('walk', 11, 9),
        name: 'Caminar',
        startedAt: new Date(2026, 11, 9, 18).getTime(),
        completedAt: new Date(2026, 11, 9, 18, 30).getTime(),
        type: 'cardio',
        activity: 'walk',
        distanceM: 3000,
      },
      { ...workout('lift', 11, 9), type: 'strength' },
    ],
    isLoading: false,
  } as never);
  render(<WorkoutCalendarScreen />);
  fireEvent.click(screen.getByTestId('calendar-day-2026-12-09'));

  const item = screen.getByText('Caminar');
  expect(item.getAttribute('data-description')).toContain('3');
  expect(item.getAttribute('data-description')).toContain('km');
});

it('makes only trained days pressable and offers older months while there are any', () => {
  jest.mocked(useTrainingWorkouts).mockReturnValue({
    data: [workout('old', 4, 1)],
    isLoading: false,
  } as never);
  render(<WorkoutCalendarScreen />);

  expect(screen.queryByTestId('calendar-day-2026-12-01')).toBeNull();
  expect(screen.queryByTestId('calendar-month-2026-05')).toBeNull();
  fireEvent.click(screen.getByText('profileHome.olderMonths'));
  expect(screen.getByTestId('calendar-month-2026-05')).toBeTruthy();
});
