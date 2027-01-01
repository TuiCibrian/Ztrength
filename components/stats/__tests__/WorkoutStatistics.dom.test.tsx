import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import WorkoutStatisticsScreen from '@/app/app/workout/statistics';
import { useTrainingStats } from '@/components/stats/useTrainingStats';
import { useTrainingStatsData } from '@/components/stats/useTrainingStatsData';
import type { StatsWorkout } from '@/utils/trainingStats/types';
import { THEMES } from '@/theme';

const mockRouter = { navigate: jest.fn(), push: jest.fn() };
let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('react-i18next', () => {
  const flatten = (node: unknown, prefix = '', out: Record<string, string> = {}) => {
    if (typeof node === 'string') {
      out[prefix] = node;
      return out;
    }
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        flatten(value, prefix ? `${prefix}.${key}` : key, out);
      }
    }
    return out;
  };
  const flat = {
    ...flatten(require('@/lang/locales/en-us/common.json')),
    ...flatten(require('@/lang/locales/en-us/profileHome.json')),
    ...flatten(require('@/lang/locales/en-us/workoutSession.json')),
  };
  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({
      i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
      t: (key: string, options?: Record<string, unknown>) => {
        let template = flat[key];
        if (template === undefined && typeof options?.count === 'number') {
          template = flat[`${key}_${options.count === 1 ? 'one' : 'other'}`];
        }
        return (template ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? '')
        );
      },
    }),
  };
});
jest.mock('lucide-react-native', () => new Proxy({ __esModule: true }, { get: () => () => null }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getThemePreference: jest.fn(async () => null),
    get: jest.fn(async () => null),
  },
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 11, 31).getTime(),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => false }),
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {actions}
    </div>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button type="button" aria-label={accessibilityLabel} data-testid={testID} onClick={onPress} />
  ),
}));
jest.mock('@/components/theme/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    value,
    onValueChange,
  }: {
    options: { label: string; value: string }[];
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <div role="radiogroup">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({
    title,
    children,
  }: {
    title?: string;
    children: React.ReactNode;
    testID?: string;
  }) => (
    <div>
      {title ? <h2>{title}</h2> : null}
      {children}
    </div>
  ),
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    title,
    subtitle,
    value,
    onPress,
    testID,
    accessibilityLabel,
  }: {
    title: string;
    subtitle?: string;
    value?: string;
    onPress?: () => void;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <button type="button" data-testid={testID} aria-label={accessibilityLabel} onClick={onPress}>
      {title}
      {subtitle ? ` ${subtitle}` : ''}
      {value ? ` ${value}` : ''}
    </button>
  ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({
    title,
    description,
    onButtonPress,
  }: {
    title: string;
    description: string;
    onButtonPress?: () => void;
  }) => (
    <div>
      <p>{title}</p>
      <p>{description}</p>
      <button type="button" onClick={onButtonPress}>
        retry
      </button>
    </div>
  ),
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({
  EmptyStateCard: ({
    title,
    description,
    buttonLabel,
    onButtonPress,
  }: {
    title: string;
    description: string;
    buttonLabel: string;
    onButtonPress: () => void;
  }) => (
    <div>
      <p>{title}</p>
      <p>{description}</p>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
    </div>
  ),
}));
jest.mock('@/components/stats/useTrainingStats', () => ({ useTrainingStats: jest.fn() }));
jest.mock('@/components/stats/useTrainingStatsData', () => ({ useTrainingStatsData: jest.fn() }));
jest.mock('@/components/stats/StatsShareSheet', () => ({
  StatsShareSheet: ({
    visible,
    period,
    onClose,
  }: {
    visible: boolean;
    period: string;
    onClose: () => void;
  }) =>
    visible ? (
      <div data-testid="share-sheet">
        {period}
        <button type="button" onClick={onClose}>
          close-share
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ViewExerciseModal', () => ({
  __esModule: true,
  default: ({ exerciseId }: { exerciseId?: string | null }) => (
    <div data-testid="exercise-modal">{exerciseId}</div>
  ),
}));
jest.mock('react-native-svg', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const element =
    (tag: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      createElement(tag, props, children as never);

  return {
    Line: element('line'),
    Polygon: element('polygon'),
    Svg: element('svg'),
    Text: element('text'),
  };
});

const useTrainingStatsMock = jest.mocked(useTrainingStats);
const useTrainingStatsDataMock = jest.mocked(useTrainingStatsData);
const theme = THEMES['kinetic-depth'];

const bench = {
  id: 'bench',
  name: 'Bench press',
  trackingType: 'weight_reps',
  equipmentType: 'barbell',
  muscles: [
    { name: 'pectoralis_major', role: 'primary' as const },
    { name: 'triceps', role: 'secondary' as const },
    { name: 'anterior_deltoid', role: 'secondary' as const },
  ],
};
const squat = {
  id: 'squat',
  name: 'Squat',
  trackingType: 'weight_reps',
  equipmentType: 'barbell',
  muscles: [{ name: 'quadriceps', role: 'primary' as const }],
};

const performedSet = (id: string, weight: number, reps: number, setOrder: number) => ({
  id,
  weight,
  reps,
  setOrder,
  createdAt: setOrder,
  setType: 'normal',
  completionStatus: 'performed' as const,
});

const at = (month: number, day: number, hour = 12) => new Date(2026, month, day, hour).getTime();
const workout = ({
  id,
  startedAt,
  durationMs,
  exercises,
}: {
  id: string;
  startedAt: number;
  durationMs: number;
  exercises: StatsWorkout['exercises'];
}): StatsWorkout => ({
  id,
  name: '',
  startedAt,
  completedAt: startedAt + durationMs,
  pausedMs: null,
  timezone: null,
  exercises,
});

const currentOne = workout({
  id: 'w1',
  startedAt: at(11, 10),
  durationMs: 3_600_000,
  exercises: [
    {
      id: 'w1-bench',
      exerciseId: 'bench',
      exerciseOrder: 0,
      exercise: bench,
      sets: [performedSet('s1', 100, 10, 1), performedSet('s2', 100, 10, 2)],
    },
    {
      id: 'w1-squat',
      exerciseId: 'squat',
      exerciseOrder: 1,
      exercise: squat,
      sets: [performedSet('s3', 50, 10, 1)],
    },
  ],
});
const currentTwo = workout({
  id: 'w2',
  startedAt: at(11, 20),
  durationMs: 1_800_000,
  exercises: [
    {
      id: 'w2-bench',
      exerciseId: 'bench',
      exerciseOrder: 0,
      exercise: bench,
      sets: [performedSet('s4', 100, 10, 1)],
    },
  ],
});
const previousOne = workout({
  id: 'p1',
  startedAt: at(10, 20),
  durationMs: 7_200_000,
  exercises: [
    {
      id: 'p1-bench',
      exerciseId: 'bench',
      exerciseOrder: 0,
      exercise: bench,
      sets: [performedSet('s5', 100, 10, 1)],
    },
  ],
});
const DATASET = {
  workouts: [currentOne, currentTwo, previousOne],
  bodyWeightKg: 75,
};

const normalizeColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;
  return element.style.color;
};

const mockStats = (overrides: Partial<ReturnType<typeof useTrainingStats>> = {}) => {
  useTrainingStatsMock.mockReturnValue({
    data: DATASET,
    isLoading: false,
    failed: false,
    retry: jest.fn(),
    ...overrides,
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  mockStats();
  useTrainingStatsDataMock.mockReturnValue({
    dataset: null,
    isLoading: false,
    failed: false,
    retry: jest.fn(),
  });
});

describe('WorkoutStatisticsScreen', () => {
  it('shows the four totals and colours up green and down neutral', () => {
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByText('Statistics')).toBeTruthy();
    expect(screen.getByTestId('stats-total-workouts').textContent).toBe('2');
    expect(screen.getByTestId('stats-total-duration').textContent).toBe('1 h 30 min');
    expect(screen.getByTestId('stats-total-volume').textContent).toBe('3,500 kg');
    expect(screen.getByTestId('stats-total-sets').textContent).toBe('4');

    const workoutsDiff = screen.getByTestId('stats-diff-workouts');
    expect(workoutsDiff.textContent).toBe('1 more');
    expect(workoutsDiff.style.color).toBe(normalizeColor(theme.colors.status.green));
    const durationDiff = screen.getByTestId('stats-diff-duration');
    expect(durationDiff.textContent).toBe('30 min less');
    expect(durationDiff.style.color).toBe(normalizeColor(theme.colors.text.secondary));
    expect(screen.getByTestId('stats-diff-volume').textContent).toBe('2,500 kg more');
    expect(screen.getByTestId('stats-diff-sets').textContent).toBe('3 more');
  });

  it('shows the radar with both legends and opens sets by muscle with the same period', () => {
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByTestId('muscle-radar').getAttribute('role')).toBe('img');
    expect(screen.getByText('Muscle split')).toBeTruthy();
    expect(screen.getByText('Last 30 days')).toBeTruthy();
    expect(screen.getByText('The 30 days before')).toBeTruthy();

    fireEvent.click(screen.getByTestId('stats-muscle-split'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/app/workout/muscle-sets?period=30d');

    fireEvent.click(screen.getByRole('radio', { name: '3 months' }));
    expect(screen.getByText('Last 3 months')).toBeTruthy();
    expect(screen.getByText('The 3 months before')).toBeTruthy();
    fireEvent.click(screen.getByTestId('stats-muscle-split'));
    expect(mockRouter.navigate).toHaveBeenLastCalledWith('/app/workout/muscle-sets?period=3m');
  });

  it('shows the monthly reports card from the loaded workouts and opens a month report', () => {
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByTestId('month-reports-card')).toBeTruthy();
    expect(screen.getByTestId('month-reports-month-2026-12')).toBeTruthy();
    expect(screen.getByTestId('month-reports-month-2026-11')).toBeTruthy();
    expect(useTrainingStatsDataMock).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByTestId('month-reports-month-2026-11'));
    expect(mockRouter.push).toHaveBeenCalledWith('/app/workout/month-report?month=2026-11');
  });

  it('lists the main exercises and opens the chosen exercise page', () => {
    render(<WorkoutStatisticsScreen />);

    const benchRow = screen.getByTestId('stats-exercise-bench');
    expect(benchRow.textContent).toContain('Bench press');
    expect(benchRow.textContent).toContain('2 times');
    const squatRow = screen.getByTestId('stats-exercise-squat');
    expect(squatRow.textContent).toContain('Squat');
    expect(squatRow.textContent).toContain('1 time');
    expect(screen.queryByTestId('exercise-modal')).toBeNull();

    fireEvent.click(benchRow);
    expect(screen.getByTestId('exercise-modal').textContent).toBe('bench');
  });

  it('opens the share preview and the body and food progress screen', () => {
    render(<WorkoutStatisticsScreen />);

    expect(screen.queryByTestId('share-sheet')).toBeNull();
    fireEvent.click(screen.getByTestId('stats-share'));
    expect(screen.getByTestId('share-sheet').textContent).toContain('30d');
    fireEvent.click(screen.getByText('close-share'));
    expect(screen.queryByTestId('share-sheet')).toBeNull();

    const progressRow = screen.getByTestId('stats-open-progress');
    expect(progressRow.textContent).toContain('Body and food progress');
    fireEvent.click(progressRow);
    expect(mockRouter.navigate).toHaveBeenCalledWith('/app/progress');
  });

  it('hides the difference and the previous legend on the all period', () => {
    render(<WorkoutStatisticsScreen />);
    fireEvent.click(screen.getByRole('radio', { name: 'All' }));

    expect(screen.queryByTestId('stats-diff-workouts')).toBeNull();
    expect(screen.getByText('All time')).toBeTruthy();
    expect(screen.queryByText('The year before')).toBeNull();
  });

  it('says the counted sets have no assigned muscle instead of claiming there are no sets', () => {
    const unassigned = {
      id: 'cardio',
      name: 'Run',
      trackingType: 'duration',
      equipmentType: 'bodyweight',
      muscles: [],
    };
    const unassignedWorkout = workout({
      id: 'w-unassigned',
      startedAt: at(11, 25),
      durationMs: 1_800_000,
      exercises: [
        {
          id: 'w-unassigned-run',
          exerciseId: 'cardio',
          exerciseOrder: 0,
          exercise: unassigned,
          sets: [performedSet('u1', 0, 0, 1)],
        },
      ],
    });
    mockStats({ data: { workouts: [unassignedWorkout], bodyWeightKg: 75 } });
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByTestId('stats-radar-empty').textContent).toBe(
      'These exercises have no muscle assigned.'
    );
  });

  it('says when a period has no workouts, sets or exercises', () => {
    const oldWorkout = workout({
      id: 'old',
      startedAt: new Date(2024, 0, 10, 12).getTime(),
      durationMs: 3_600_000,
      exercises: [
        {
          id: 'old-bench',
          exerciseId: 'bench',
          exerciseOrder: 0,
          exercise: bench,
          sets: [performedSet('old-s1', 100, 10, 1)],
        },
      ],
    });
    mockStats({ data: { workouts: [oldWorkout], bodyWeightKg: 75 } });
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByTestId('stats-empty-period').textContent).toBe(
      'No workouts in this period.'
    );
    expect(screen.getByTestId('stats-radar-empty').textContent).toBe('No sets in this period.');
    expect(screen.getByTestId('stats-exercises-empty').textContent).toContain(
      'No exercises in this period.'
    );
  });

  it('shows loading, error with retry and the empty state', () => {
    const retry = jest.fn();
    mockStats({ isLoading: true, failed: false, retry });
    const view = render(<WorkoutStatisticsScreen />);
    expect(screen.getByTestId('stats-loading')).toBeTruthy();
    view.unmount();

    mockStats({ isLoading: false, failed: true, retry });
    const failedView = render(<WorkoutStatisticsScreen />);
    expect(screen.getByText('Could not load statistics')).toBeTruthy();
    fireEvent.click(screen.getByText('retry'));
    expect(retry).toHaveBeenCalledTimes(1);
    failedView.unmount();

    mockStats({ data: { workouts: [], bodyWeightKg: 0 }, retry });
    render(<WorkoutStatisticsScreen />);
    expect(screen.getByText('No workouts yet')).toBeTruthy();
    fireEvent.click(screen.getByText('Go to workouts'));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/app/workout/workouts');
  });

  it('shows the total volume in pounds for imperial accounts', () => {
    mockUnits = 'imperial';
    render(<WorkoutStatisticsScreen />);

    expect(screen.getByTestId('stats-total-volume').textContent).toBe('7,716 lb');
  });
});
