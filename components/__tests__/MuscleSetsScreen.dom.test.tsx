import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';

import MuscleSetsScreen from '@/app/app/workout/muscle-sets';
import { useMuscleSetsData } from '@/hooks/useMuscleSetsData';
import { THEMES } from '@/theme';
import { at, block, exercise, workout } from '@/utils/trainingStats/__tests__/fixtures';

let mockBodyProps: {
  slugColors?: ReadonlyMap<string, string>;
  onMusclePress?: (slug: string) => void;
} = {};
let mockPeriodParam: string | string[] | undefined;

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ period: mockPeriodParam }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'muscleSets.weekly.total') {
        return `${String(options?.value)} total`;
      }

      if (key === 'muscleSets.legend.zero') {
        return '0';
      }

      if (key === 'muscleSets.legend.range') {
        return `${String(options?.from)}-${String(options?.to)}`;
      }

      if (key === 'muscleSets.legend.moreThan') {
        return `>${String(options?.value)}`;
      }

      if (key === 'muscleSets.bars.a11y') {
        return `${String(options?.muscle)}: ${String(options?.value)} sets`;
      }

      if (key === 'muscleSets.breakdown.weekly') {
        return `${String(options?.value)} per week`;
      }

      if (key === 'muscleSets.breakdown.total') {
        return `${String(options?.value)} total sets`;
      }

      if (key === 'muscleSets.breakdown.sets') {
        return `${String(options?.value)} sets`;
      }

      return key;
    },
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => () => null;

  return new Proxy({ __esModule: true }, { get: (_, name) => icon(String(name)) });
});
jest.mock('@/hooks/useMuscleSetsData', () => ({ useMuscleSetsData: jest.fn() }));
jest.mock('@/hooks/useLocalToday', () => ({
  useLocalToday: () => new Date(2026, 11, 31, 0, 0).getTime(),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => false }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => <div>{title}</div>,
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    value,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button
          key={option.value}
          aria-pressed={option.value === value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({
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
      <span>{title}</span>
      <span>{description}</span>
      <button onClick={onButtonPress}>{buttonLabel}</button>
    </div>
  ),
}));
jest.mock('@/components/BodyHighlighter', () => ({
  __esModule: true,
  default: (props: {
    slugColors?: ReadonlyMap<string, string>;
    onMusclePress?: (slug: string) => void;
  }) => {
    mockBodyProps = props;
    return (
      <div>
        <button data-testid="body-chest" onClick={() => props.onMusclePress?.('chest')}>
          body
        </button>
        <button data-testid="body-triceps" onClick={() => props.onMusclePress?.('triceps')}>
          triceps
        </button>
      </div>
    );
  },
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    subtitle,
    children,
    onClose,
  }: {
    visible: boolean;
    title: string;
    subtitle?: string;
    children?: React.ReactNode;
    onClose?: () => void;
  }) =>
    visible ? (
      <div data-testid="bottom-popup">
        <span>{title}</span>
        <span>{subtitle}</span>
        <button onClick={onClose}>close-sheet</button>
        {children}
      </div>
    ) : null,
}));

const bench = exercise('bench', {
  name: 'Bench press',
  muscles: [
    { name: 'pectoralis_major', role: 'primary' },
    { name: 'triceps', role: 'secondary' },
  ],
});

const sets = (count: number) => Array.from({ length: count }, () => ({}));
const recent = workout({
  id: 'recent',
  startedAt: at(2026, 12, 20),
  exercises: [block(bench, sets(25), 'recent-bench')],
});
const older = workout({
  id: 'older',
  startedAt: at(2026, 9, 1),
  exercises: [block(bench, sets(10), 'older-bench')],
});

const load = jest.mocked(useMuscleSetsData);

describe('MuscleSetsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBodyProps = {};
    mockPeriodParam = undefined;
  });

  it('shows a loading state while the history loads', () => {
    load.mockReturnValue({
      data: { workouts: [], bodyWeightKg: 0 },
      isLoading: true,
      hasError: false,
      retry: jest.fn(),
    });

    render(<MuscleSetsScreen />);

    expect(screen.getByText('muscleSets.title')).toBeTruthy();
    expect(screen.getByTestId('muscle-sets-loading')).toBeTruthy();
  });

  it('shows an error state that retries', () => {
    const retry = jest.fn();
    load.mockReturnValue({
      data: { workouts: [], bodyWeightKg: 0 },
      isLoading: false,
      hasError: true,
      retry,
    });

    render(<MuscleSetsScreen />);

    expect(screen.getByText('muscleSets.error.title')).toBeTruthy();
    expect(screen.getByText('muscleSets.error.description')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state when the period has no sets', () => {
    load.mockReturnValue({
      data: { workouts: [], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });

    render(<MuscleSetsScreen />);

    expect(screen.getByTestId('muscle-sets-empty')).toBeTruthy();
    expect(screen.getByText('muscleSets.empty.title')).toBeTruthy();
    expect(screen.getByText('muscleSets.empty.description')).toBeTruthy();
    expect(screen.queryByTestId('body-chest')).toBeNull();
  });

  it('shows the map, legend and six group bars for the period', () => {
    load.mockReturnValue({
      data: { workouts: [recent], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });

    render(<MuscleSetsScreen />);

    expect(mockBodyProps.slugColors?.get('chest')).toBe(
      THEMES['kinetic-depth'].colors.muscleLevels.green
    );
    expect(mockBodyProps.slugColors?.get('triceps')).toBe(
      THEMES['kinetic-depth'].colors.muscleLevels.yellow
    );
    expect(screen.getByTestId('muscle-level-legend')).toBeTruthy();
    expect(screen.getByText('15 total')).toBeTruthy();
    expect(screen.getByText('muscleSets.note')).toBeTruthy();
    for (const group of ['chest', 'back', 'shoulders', 'legs', 'arms', 'abs']) {
      expect(screen.getByTestId(`muscle-group-${group}`)).toBeTruthy();
    }
  });

  it('recomputes when the period changes', () => {
    load.mockReturnValue({
      data: { workouts: [recent, older], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });

    render(<MuscleSetsScreen />);

    expect(screen.getByText('6 total')).toBeTruthy();
    fireEvent.click(screen.getByText('muscleSets.period.all'));
    expect(screen.getByText('2 total')).toBeTruthy();
  });

  it('opens with the period handed by Statistics and keeps its period control working', () => {
    load.mockReturnValue({
      data: { workouts: [recent, older], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });
    mockPeriodParam = '3m';

    const view = render(<MuscleSetsScreen />);

    expect(screen.getByText('muscleSets.period.3m').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('muscleSets.period.30d').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('2 total')).toBeTruthy();

    fireEvent.click(screen.getByText('muscleSets.period.30d'));
    expect(screen.getByText('muscleSets.period.30d').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('6 total')).toBeTruthy();

    mockPeriodParam = 'all';
    view.rerender(<MuscleSetsScreen />);
    expect(screen.getByText('muscleSets.period.all').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('2 total')).toBeTruthy();
  });

  it('falls back to 30 days when the route period is invalid', () => {
    load.mockReturnValue({
      data: { workouts: [recent, older], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });
    mockPeriodParam = 'bogus';

    render(<MuscleSetsScreen />);

    expect(screen.getByText('muscleSets.period.30d').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('6 total')).toBeTruthy();
  });

  it('lists the exercises that add sets when a bar or a muscle is tapped', () => {
    load.mockReturnValue({
      data: { workouts: [recent], bodyWeightKg: 0 },
      isLoading: false,
      hasError: false,
      retry: jest.fn(),
    });

    render(<MuscleSetsScreen />);

    fireEvent.click(screen.getByTestId('muscle-group-chest'));
    const groupSheet = within(screen.getByTestId('bottom-popup'));
    expect(groupSheet.getByText('workout.muscleGroups.chest')).toBeTruthy();
    expect(groupSheet.getByText('15 per week')).toBeTruthy();
    expect(groupSheet.getByText('25 total sets')).toBeTruthy();
    expect(groupSheet.getByText('Bench press')).toBeTruthy();
    expect(groupSheet.getByText('25 sets')).toBeTruthy();
    expect(groupSheet.getByText('muscleSets.breakdown.note')).toBeTruthy();

    fireEvent.click(screen.getByText('close-sheet'));
    expect(screen.queryByTestId('bottom-popup')).toBeNull();

    fireEvent.click(screen.getByTestId('body-triceps'));
    const muscleSheet = within(screen.getByTestId('bottom-popup'));
    expect(muscleSheet.getByText('muscleLoad.muscles.triceps')).toBeTruthy();
    expect(muscleSheet.getByText('7 per week')).toBeTruthy();
    expect(muscleSheet.getByText('12.5 total sets')).toBeTruthy();
    expect(muscleSheet.getByText('12.5 sets')).toBeTruthy();
  });
});
