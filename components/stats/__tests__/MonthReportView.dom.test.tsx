/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { enUS, es as esES } from 'date-fns/locale';

import { MonthReportView } from '@/components/stats/MonthReportView';
import { at, block, exercise, workout } from '@/utils/trainingStats/__tests__/fixtures';
import { monthReport } from '@/utils/trainingStats/monthReport';
import type { ExerciseRecord } from '@/utils/trainingStats/records';
import type { StatsWorkout } from '@/utils/trainingStats/types';

const mockPush = jest.fn();
let mockExerciseUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const messages: Record<string, string> = {
        'monthReport.workouts': 'Workouts',
        'monthReport.duration': 'Duration',
        'monthReport.volume': 'Volume',
        'monthReport.streak': 'Streak',
        'monthReport.average': '{{value}} average',
        'monthReport.moreThan': '{{value}} more than in {{month}}',
        'monthReport.lessThan': '{{value}} less than in {{month}}',
        'monthReport.sameAs': 'Same as in {{month}}',
        'monthReport.inProgress': 'In progress',
        'monthReport.trainedDays': 'Days you trained',
        'monthReport.records': 'Records of the month',
        'monthReport.noRecords': 'No new records this month',
        'monthReport.recordBefore': '{{type}} · Before, {{value}}',
        'monthReport.emptyTitle': 'No workouts this month',
        'monthReport.emptyDescription': 'There are no finished workouts in this month.',
        'monthReport.goToCurrentMonth': 'Go to this month',
        'monthReport.unnamedWorkout': 'Workout',
        'workoutSession.repsShort': 'reps',
        'workoutSession.kg': 'kg',
        'workoutSession.lb': 'lb',
        'weeklyReview.prTypes.weight': 'Heaviest weight',
      };
      if (key === 'monthReport.weeks') {
        const count = Number(options?.count ?? 0);
        return `${count} ${count === 1 ? 'week' : 'weeks'}`;
      }
      if (key === 'monthReport.trainedDay') {
        return `${String(options?.date)}: ${String(options?.count)} workouts`;
      }
      let text = messages[key] ?? key;
      for (const [name, value] of Object.entries(options ?? {})) {
        text = text.replaceAll(`{{${name}}}`, String(value));
      }

      return text;
    },
  }),
}));
jest.mock('lucide-react-native', () => ({
  CalendarX: () => <span data-testid="calendar-x" />,
  Dumbbell: () => <span data-testid="dumbbell" />,
  Trophy: () => <span data-testid="trophy" />,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { lg: 20, '5xl': 48 },
    colors: {
      accent: { primary: '#f00' },
      text: { secondary: '#777', tertiary: '#999' },
      status: { green: '#0a0' },
    },
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
    formatGroupedInteger: (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  }),
}));
jest.mock('@/hooks/useDurationLabel', () => ({
  useDurationLabel: () => (totalSeconds: number) => {
    if (totalSeconds >= 3600) {
      return `${Math.floor(totalSeconds / 3600)} h ${Math.floor((totalSeconds % 3600) / 60)} min`;
    }

    return `${Math.floor(totalSeconds / 60)} min`;
  },
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinBox', () => ({
  useSkinInk: () => '#f00',
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" onClick={onPress} data-testid={testID}>
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => mockExerciseUnits }),
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: ({ visible, workoutId }: { visible: boolean; workoutId: string }) =>
    visible ? <div data-testid="past-workout-modal" data-id={workoutId} /> : null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
  }: {
    visible: boolean;
    title: string;
    items: { title: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div data-testid="day-menu">
        <span>{title}</span>
        {items.map((item) => (
          <button key={item.title} type="button" onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/stats/MonthReportShareSheet', () => ({
  MonthReportShareSheet: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="share-sheet" /> : null,
}));

const bench = exercise('bench', { name: 'Bench press' });
const squat = exercise('squat', { name: 'Squat' });

const dec1 = workout({
  id: 'dec1',
  name: 'Push day',
  startedAt: at(2026, 12, 1, 10),
  exercises: [block(bench, [{ id: 's1', weight: 80, reps: 8 }])],
});
const dec3a = workout({
  id: 'dec3a',
  name: 'Pull day',
  startedAt: at(2026, 12, 3, 10),
  exercises: [block(bench, [{ id: 's2', weight: 90, reps: 8 }])],
});
const dec3b = workout({
  id: 'dec3b',
  name: 'Leg day',
  startedAt: at(2026, 12, 3, 18),
  exercises: [block(squat, [{ id: 's3', weight: 100, reps: 5 }])],
});
const nov20 = workout({
  id: 'nov20',
  name: 'November',
  startedAt: at(2026, 11, 20, 10),
  exercises: [block(bench, [{ id: 's4', weight: 70, reps: 8 }])],
});

function renderView({
  workouts,
  month = at(2026, 12, 1, 0),
  today = at(2027, 1, 15),
  units = 'metric',
  records,
  onGoToCurrentMonth = jest.fn(),
  shareOpen = false,
  locale = enUS,
}: {
  workouts: readonly StatsWorkout[];
  month?: number;
  today?: number;
  units?: 'metric' | 'imperial';
  records?: readonly ExerciseRecord[];
  onGoToCurrentMonth?: () => void;
  shareOpen?: boolean;
  locale?: typeof enUS;
}) {
  const computed = monthReport({ workouts, month, today, weekStartsOn: 1 });
  const report = records ? { ...computed, records: [...records] } : computed;
  return render(
    <MonthReportView
      workouts={workouts}
      month={month}
      monthLabel="December 2026"
      today={today}
      weekStartsOn={1}
      locale={locale}
      units={units}
      report={report}
      onGoToCurrentMonth={onGoToCurrentMonth}
      shareOpen={shareOpen}
      onCloseShare={jest.fn()}
    />
  );
}

const recordDate = at(2026, 12, 3, 10);
const previousDate = at(2026, 11, 20, 10);

function baseRecord(
  overrides: Partial<ExerciseRecord> & Pick<ExerciseRecord, 'type'>
): ExerciseRecord {
  return {
    exerciseId: 'record-bench',
    exerciseName: 'Bench press',
    trackingType: 'weight_reps',
    previousBest: { weight: 80, reps: 10, volume: 800, date: previousDate },
    newRecord: { weight: 90, reps: 10, volume: 900 },
    workoutId: 'record-dec',
    date: recordDate,
    day: at(2026, 12, 3, 0),
    kinds: [overrides.type],
    newSet: {},
    previousSet: {},
    ...overrides,
  };
}

const mixedUnitRecords: ExerciseRecord[] = [
  baseRecord({ type: 'weight' }),
  baseRecord({ type: 'volume' }),
  baseRecord({ type: 'one_rep_max' }),
  baseRecord({
    exerciseId: 'record-run',
    exerciseName: 'Run',
    trackingType: 'distance_duration',
    type: 'distance',
    previousBest: {
      weight: 0,
      reps: 0,
      volume: 0,
      date: previousDate,
      durationS: 1200,
      distanceM: 3000,
    },
    newRecord: { weight: 0, reps: 0, volume: 0, durationS: 1800, distanceM: 5000 },
  }),
];

describe('MonthReportView', () => {
  beforeEach(() => {
    mockExerciseUnits = 'metric';
  });

  it('shows the totals, comparison with the previous month, trained days and records', () => {
    renderView({ workouts: [nov20, dec1, dec3a, dec3b] });

    expect(screen.getByTestId('month-summary-workouts').textContent).toContain('3');
    expect(screen.getByTestId('month-summary-workouts').textContent).toContain(
      '2 more than in November'
    );
    expect(screen.getByTestId('month-summary-volume').textContent).toContain('1,860 kg');
    expect(screen.getByTestId('month-summary-streak').textContent).toContain('0 weeks');
    expect(screen.getByTestId('month-calendar-day-2026-12-01')).toBeTruthy();
    expect(screen.getByTestId('month-calendar-day-2026-12-03')).toBeTruthy();
    expect(screen.getByText('Heaviest weight · Before, 70 kg')).toBeTruthy();
    expect(screen.getAllByTestId(/^month-record-bench-weight-/)).toHaveLength(1);
  });

  it('keeps volume and distance in account units while weights follow an imperial exercise override', () => {
    mockExerciseUnits = 'imperial';
    renderView({ workouts: [nov20, dec1], units: 'metric', records: mixedUnitRecords });

    const weightRow =
      screen.getByTestId(`month-record-record-bench-weight-${recordDate}`).textContent ?? '';
    expect(weightRow).toContain('198.4 lb');
    expect(weightRow).toContain('Before, 176.4 lb');

    const volumeRow =
      screen.getByTestId(`month-record-record-bench-volume-${recordDate}`).textContent ?? '';
    expect(volumeRow).toContain('900 kg');
    expect(volumeRow).toContain('Before, 800 kg');

    const distanceRow =
      screen.getByTestId(`month-record-record-run-distance-${recordDate}`).textContent ?? '';
    expect(distanceRow).toContain('5 km');
    expect(distanceRow).toContain('Before, 3 km');

    const oneRepMaxRow =
      screen.getByTestId(`month-record-record-bench-one_rep_max-${recordDate}`).textContent ?? '';
    expect(oneRepMaxRow).toContain('198.4 lb × 10');
    expect(oneRepMaxRow).toContain('Before, 176.4 lb × 10');
  });

  it('keeps volume and distance in account units while weights follow a metric exercise override', () => {
    mockExerciseUnits = 'metric';
    renderView({ workouts: [nov20, dec1], units: 'imperial', records: mixedUnitRecords });

    const weightRow =
      screen.getByTestId(`month-record-record-bench-weight-${recordDate}`).textContent ?? '';
    expect(weightRow).toContain('90 kg');
    expect(weightRow).toContain('Before, 80 kg');

    const volumeRow =
      screen.getByTestId(`month-record-record-bench-volume-${recordDate}`).textContent ?? '';
    expect(volumeRow).toContain('1,984.2 lb');
    expect(volumeRow).toContain('Before, 1,763.7 lb');

    const distanceRow =
      screen.getByTestId(`month-record-record-run-distance-${recordDate}`).textContent ?? '';
    expect(distanceRow).toContain('3.11 mi');
    expect(distanceRow).toContain('Before, 1.86 mi');

    const oneRepMaxRow =
      screen.getByTestId(`month-record-record-bench-one_rep_max-${recordDate}`).textContent ?? '';
    expect(oneRepMaxRow).toContain('90 kg × 10');
    expect(oneRepMaxRow).toContain('Before, 80 kg × 10');
  });

  it('marks the current month as in progress and compares nothing yet', () => {
    renderView({ workouts: [nov20, dec1, dec3a, dec3b], today: at(2026, 12, 15) });

    expect(screen.getByText('In progress')).toBeTruthy();
    expect(screen.getByTestId('month-summary-workouts').textContent).not.toContain('November');
    expect(screen.getByTestId('month-summary-volume').textContent).not.toContain('November');
    expect(screen.getByTestId('month-summary-duration').textContent).toContain('average');
  });

  it('opens a single workout of a trained day directly', () => {
    renderView({ workouts: [nov20, dec1, dec3a, dec3b] });

    fireEvent.click(screen.getByTestId('month-calendar-day-2026-12-01'));
    expect(screen.getByTestId('past-workout-modal').getAttribute('data-id')).toBe('dec1');
  });

  it('lists the workouts of a day with several and opens the chosen one', () => {
    renderView({ workouts: [nov20, dec1, dec3a, dec3b] });

    fireEvent.click(screen.getByTestId('month-calendar-day-2026-12-03'));
    expect(screen.getByTestId('day-menu')).toBeTruthy();
    fireEvent.click(screen.getByText('Leg day'));
    expect(screen.getByTestId('past-workout-modal').getAttribute('data-id')).toBe('dec3b');
  });

  it('shows an empty state with a way back to the current month', () => {
    const onGoToCurrentMonth = jest.fn();
    renderView({ workouts: [], month: at(2026, 11, 1, 0), onGoToCurrentMonth });

    expect(screen.getByTestId('month-empty')).toBeTruthy();
    expect(screen.getByText('No workouts this month')).toBeTruthy();
    fireEvent.click(screen.getByTestId('month-report-go-current'));
    expect(onGoToCurrentMonth).toHaveBeenCalledTimes(1);
  });

  it('does not offer to go to the current month when it is already empty', () => {
    renderView({ workouts: [], today: at(2026, 12, 15) });

    expect(screen.getByTestId('month-empty')).toBeTruthy();
    expect(screen.queryByTestId('month-report-go-current')).toBeNull();
  });

  it('centres the in-progress tag when the month is empty', () => {
    renderView({ workouts: [], today: at(2026, 12, 15) });

    const tag = screen.getByText('In progress').parentElement;
    expect(tag?.style.alignSelf).toBe('center');
  });

  it('draws the month calendar as week rows of seven cells with 1 December under Tuesday', () => {
    renderView({ workouts: [nov20, dec1, dec3a, dec3b], locale: esES });

    const calendar = screen.getByTestId('month-calendar');
    const header = calendar.children[1] as HTMLElement;
    const grid = calendar.children[2] as HTMLElement;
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
    const trainedDec1 = screen.getByTestId('month-calendar-day-2026-12-01');
    const cell = trainedDec1.parentElement as HTMLElement;
    expect(Array.from(firstWeek.children).indexOf(cell)).toBe(tuesdayIndex);
  });
});
