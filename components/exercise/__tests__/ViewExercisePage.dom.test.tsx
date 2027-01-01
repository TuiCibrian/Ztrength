/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import ViewExerciseModal from '@/components/modals/ViewExerciseModal';

const mockDictionary = {
  ...require('@/lang/locales/en-us/exercises.json'),
  ...require('@/lang/locales/en-us/common.json'),
  ...require('@/lang/locales/en-us/workoutSession.json'),
  ...require('@/lang/locales/en-us/strengthLevels.json'),
  ...require('@/lang/locales/en-us/workouts.json'),
  ...require('@/lang/locales/en-us/workoutHistory.json'),
  ...require('@/lang/locales/en-us/workout.json'),
};

const mockT = (key: string, options?: Record<string, unknown>) => {
  const value = key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], mockDictionary);
  if (typeof value !== 'string') {
    return key;
  }

  return value.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(options?.[name] ?? ''));
};

const mockLoadForExercise = jest.fn();

const mockExercise = {
  id: 'ex-bench',
  name: 'Bench Press',
  muscleGroup: 'chest',
  equipmentType: 'barbell',
  mechanicType: 'compound',
  trackingType: 'weight_reps',
  source: 'user',
  loadMultiplier: 1,
  description: 'Press the bar with control.',
};

const mockFactState: { caption: string; value: string; tone: string }[] = [];
const mockGrades = new Map<string, unknown>();

const mockChildren = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
const mockNothing = () => null;

function set(id: string, weight: number, reps: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    setOrder: Number(id.replace(/\D/g, '')) || 1,
    createdAt: 1,
    weight,
    reps,
    durationS: null,
    distanceM: null,
    setType: 'normal',
    completionStatus: 'performed',
    ...extra,
  };
}

function workout(
  id: string,
  name: string,
  startedAt: number,
  exerciseId: string,
  sets: unknown[],
  exerciseOverrides: Record<string, unknown> = {}
) {
  return {
    id,
    name,
    startedAt,
    completedAt: startedAt + 3600000,
    pausedMs: 0,
    timezone: null,
    exercises: [
      {
        id: `${id}-block`,
        exerciseId,
        exerciseOrder: 0,
        exercise: {
          id: exerciseId,
          name: 'Bench Press',
          trackingType: 'weight_reps',
          equipmentType: 'barbell',
          muscles: [],
          ...exerciseOverrides,
        },
        sets,
      },
    ],
  };
}

function benchDataset(exerciseId = 'ex-bench') {
  const w1Start = new Date(2026, 11, 29, 10).getTime();
  const w2Start = new Date(2026, 11, 31, 10).getTime();
  return {
    bodyWeightKg: 0,
    exercise: {
      id: exerciseId,
      name: 'Bench Press',
      trackingType: 'weight_reps',
      equipmentType: 'barbell',
      muscles: [],
    },
    workouts: [
      workout('log-b', 'Push B', w1Start, exerciseId, [
        set('b1', 40, 10, { setOrder: 1, setType: 'warmup' }),
        set('b2', 67.5, 10, { setOrder: 2 }),
        set('b3', 70, 10, { setOrder: 3 }),
        set('b4', 70, 8, { setOrder: 4 }),
        set('b5', 50, 8, { setOrder: 5, setType: 'drop_set' }),
      ]),
      workout('log-a', 'Push A', w2Start, exerciseId, [
        set('a1', 77.5, 6, { setOrder: 1 }),
        set('a2', 85, 3, { setOrder: 2 }),
        set('a3', 90, 1, { setOrder: 3 }),
        set('a4', 60, 10, { setOrder: 4, setType: 'failure' }),
      ]),
    ],
  };
}

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: mockT }),
}));
jest.mock('lucide-react-native', () => ({
  AlertTriangle: () => null,
  ChartColumn: () => null,
  Copy: () => null,
  History: () => null,
  MoreVertical: () => null,
  Pencil: () => null,
  Share2: () => null,
  Trash2: () => null,
  Trophy: (props: { testID?: string }) => <span data-testid={props.testID ?? 'trophy'} />,
  Video: () => null,
  Zap: () => null,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: jest.fn() }) }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useExerciseImageSource', () => ({ useExerciseImageSource: () => undefined }));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useStrengthLevels', () => ({
  useStrengthLevels: () => ({ grades: mockGrades }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 0,
        useGrouping: false,
        ...options,
      }).format(value),
    formatGroupedInteger: (value: number) =>
      new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: true }).format(value),
    formatDecimal: (value: number, digits: number) =>
      new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value),
    formatNumber: (value: number, options: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('en-US', options).format(value),
    formatRoundedDecimal: (value: number, digits: number) =>
      new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value),
  }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({
    unitsFor: () => 'metric',
    get: () => ({}),
    weightUnitByExerciseId: new Map(),
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: () => ({ closeAfterNested: jest.fn() }),
  NestedModalScope: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/context/AppLockContext', () => ({ useAppLock: () => ({ isLocked: () => false }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database', () => ({
  database: {
    get: () => ({
      query: () => ({
        fetch: () => Promise.resolve([]),
      }),
    }),
  },
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: {
    getExerciseById: () => Promise.resolve(mockExercise),
    duplicateExercise: jest.fn(),
    deleteExercise: jest.fn(),
  },
}));
jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: {
    getAverageFrequencyPerWeek: () => Promise.resolve({ value: 3.5, unit: 'perWeek' }),
  },
}));
jest.mock('@/database/repositories/TrainingStatsRepository', () => ({
  TrainingStatsRepository: {
    loadForExercise: (...args: unknown[]) => mockLoadForExercise(...args),
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    fixedContent,
  }: {
    children?: ReactNode;
    fixedContent?: ReactNode;
  }) => (
    <div>
      {fixedContent}
      {children}
    </div>
  ),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({
    children,
    onPress,
    isPressable,
    accessibilityLabel,
  }: {
    children?: ReactNode;
    onPress?: () => void;
    isPressable?: boolean;
    accessibilityLabel?: string;
  }) =>
    isPressable ? (
      <button type="button" onClick={onPress} aria-label={accessibilityLabel}>
        {children}
      </button>
    ) : (
      <div>{children}</div>
    ),
}));
jest.mock('@/components/cards/SettingsCard', () => ({ SettingsCard: () => mockNothing() }));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: (props: { children?: ReactNode }) => mockChildren(props),
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => mockNothing() }));
jest.mock('@/components/charts/LineChart', () => ({ LineChart: () => mockNothing() }));
jest.mock('@/components/strength/StrengthLevelSummary', () => ({
  StrengthHowItWorks: () => mockNothing(),
  StrengthLevelSummary: () => <div data-testid="strength-summary" />,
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
jest.mock('@/components/theme/HeaderMenuButton', () => ({ HeaderMenuButton: () => mockNothing() }));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
    testID,
  }: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    testID?: string;
  }) => (
    <button type="button" aria-pressed={selected} onClick={onPress} data-testid={testID}>
      {label}
    </button>
  ),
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
      <span>{title}</span>
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        {buttonLabel}
      </button>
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
    buttonLabel?: string;
    onButtonPress?: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      {onButtonPress ? (
        <button type="button" onClick={onButtonPress}>
          {buttonLabel ?? 'Try again'}
        </button>
      ) : null}
    </div>
  ),
}));
jest.mock('@/components/workout/ExerciseAliasesSection', () => ({
  ExerciseAliasesSection: () => <div data-testid="aliases-section" />,
}));
jest.mock('@/components/workout/ExerciseRestrictionSection', () => ({
  ExerciseRestrictionSection: () => <div data-testid="restriction-section" />,
}));
jest.mock('@/components/workout/ExerciseUserSettingsSection', () => ({
  ExerciseUserSettingsSection: () => <div data-testid="settings-section" />,
}));
jest.mock('@/components/modals/ExerciseFactChips', () => ({
  ExerciseFactChips: ({ facts }: { facts: typeof mockFactState }) => {
    mockFactState.splice(0, mockFactState.length, ...facts);
    return <div data-testid="fact-chips">{facts.map((fact) => fact.value).join('|')}</div>;
  },
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: () => mockNothing(),
}));
jest.mock('@/components/modals/GenericEditModal', () => ({
  GenericEditModal: () => mockNothing(),
}));
jest.mock('@/components/modals/GenericEditModal/entityEditConfig', () => ({
  getEditFields: () => [],
  getExerciseTypeChangeConfirmation: jest.fn(),
}));
jest.mock('@/components/modals/GenericEditModal/useEditRecord', () => ({
  useEditRecord: () => ({ initialValues: {}, isLoading: false, error: null, save: jest.fn() }),
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: ({ visible, workoutId }: { visible: boolean; workoutId?: string }) =>
    visible ? <div data-testid="past-workout-detail" data-workout={workoutId} /> : null,
}));

beforeEach(() => {
  mockLoadForExercise.mockReset();
  mockFactState.length = 0;
  mockGrades.clear();
});

describe('ViewExerciseModal summary', () => {
  it('shows the allowed measures, records, best weight by reps and average frequency', async () => {
    mockLoadForExercise.mockResolvedValue(benchDataset());
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText('Your records');
    expect(screen.getByRole('radio', { name: 'Summary' }).getAttribute('aria-checked')).toBe(
      'true'
    );
    expect(screen.getByRole('button', { name: 'Top weight' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Estimated 1RM' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volume' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reps' })).toBeTruthy();
    expect(screen.getByText('Highest weight')).toBeTruthy();
    expect(screen.getAllByText('90 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('Best set')).toBeTruthy();
    expect(screen.getByText('Best day volume')).toBeTruthy();
    expect(screen.getByText('Best weight by reps')).toBeTruthy();
    expect(screen.getByText("Only performed sets count. Warm-ups don't count.")).toBeTruthy();
    expect(screen.getByText('Avg. Frequency')).toBeTruthy();
    expect(screen.getByText('3.5').parentElement?.textContent).toBe('3.5x / wk');

    fireEvent.click(screen.getByRole('button', { name: 'Volume' }));
    expect(screen.getByRole('button', { name: 'Volume' }).getAttribute('aria-pressed')).toBe(
      'true'
    );
    await screen.findByText('1,410 kg');
  });

  it('places the strength level in Summary below the records', async () => {
    mockLoadForExercise.mockResolvedValue(benchDataset());
    mockGrades.set('ex-bench', {
      exerciseId: 'ex-bench',
      exerciseName: 'Bench Press',
      estimated1RmKg: 100,
      grade: { level: 'intermediate' },
    });
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText('Your records');
    const records = screen.getByText('Your records');
    const strength = screen.getByTestId('strength-summary');
    expect(
      records.compareDocumentPosition(strength) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('only offers measures the tracking type allows', async () => {
    const plank = {
      ...mockExercise,
      id: 'ex-plank',
      name: 'Plank',
      trackingType: 'duration',
    };
    const start = new Date(2026, 11, 20, 10).getTime();
    mockLoadForExercise.mockResolvedValue({
      bodyWeightKg: 0,
      exercise: {
        id: 'ex-plank',
        name: 'Plank',
        trackingType: 'duration',
        equipmentType: 'bodyweight',
        muscles: [],
      },
      workouts: [
        workout('log-plank', 'Core', start, 'ex-plank', [set('p1', 0, 0, { durationS: 60 })], {
          trackingType: 'duration',
          equipmentType: 'bodyweight',
        }),
      ],
    });
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={plank as never} />);

    await screen.findByText('Your records');
    expect(screen.getByRole('button', { name: 'Duration' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Top weight' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Estimated 1RM' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volume' })).toBeNull();
    expect(screen.getByText('Longest time')).toBeTruthy();
    expect(screen.getAllByText('1:00').length).toBeGreaterThan(0);
  });
});

describe('ViewExerciseModal history', () => {
  it('lists days newest first with set type letters, the record cup and opens a workout', async () => {
    mockLoadForExercise.mockResolvedValue(benchDataset());
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));

    await screen.findByText('Push A');
    expect(screen.getByText('Thursday, December 31')).toBeTruthy();
    expect(screen.getByText('Tuesday, December 29')).toBeTruthy();
    expect(screen.getByText('Push B')).toBeTruthy();
    expect(screen.getByText('77.5 kg × 6')).toBeTruthy();
    expect(screen.getByText('90 kg × 1')).toBeTruthy();
    expect(screen.getByText('40 kg × 10')).toBeTruthy();
    expect(screen.getAllByText('W').length).toBeGreaterThan(0);
    expect(screen.getAllByText('D').length).toBeGreaterThan(0);
    expect(screen.getAllByText('F').length).toBeGreaterThan(0);

    const recordRow = screen.getByTestId('exercise-history-set-a3');
    expect(within(recordRow).getByTestId('exercise-history-record-cup')).toBeTruthy();
    const nonRecordRow = screen.getByTestId('exercise-history-set-b4');
    expect(within(nonRecordRow).queryByTestId('exercise-history-record-cup')).toBeNull();

    fireEvent.click(screen.getByText('Push A'));
    expect(screen.getByTestId('past-workout-detail').getAttribute('data-workout')).toBe('log-a');
  });

  it('shows performed warm-up sets with the warm-up badge in History', async () => {
    mockLoadForExercise.mockResolvedValue(benchDataset());
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));

    await screen.findByText('Push A');
    expect(screen.getByText('40 kg × 10')).toBeTruthy();
    const warmupRow = screen.getByTestId('exercise-history-set-b1');
    expect(within(warmupRow).getByText('W')).toBeTruthy();
    expect(within(warmupRow).queryByTestId('exercise-history-record-cup')).toBeNull();
    expect(within(screen.getByTestId('exercise-history-set-b2')).getByText('1')).toBeTruthy();
    expect(within(screen.getByTestId('exercise-history-set-b3')).getByText('2')).toBeTruthy();
    expect(within(screen.getByTestId('exercise-history-set-b4')).getByText('3')).toBeTruthy();
  });

  it('shows warm-up-only history without treating the exercise as never done', async () => {
    const onlyWarmup = { ...mockExercise, id: 'ex-warm', name: 'Warm Only' };
    mockLoadForExercise.mockResolvedValue({
      bodyWeightKg: 0,
      exercise: {
        id: 'ex-warm',
        name: 'Warm Only',
        trackingType: 'weight_reps',
        equipmentType: 'barbell',
        muscles: [],
      },
      workouts: [
        workout('log-warm', 'Warm Session', new Date(2026, 11, 28, 10).getTime(), 'ex-warm', [
          set('w1', 40, 10, { setType: 'warmup' }),
        ]),
      ],
    });
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={onlyWarmup as never} />);

    await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
    expect(screen.getByRole('radio', { name: 'Summary' }).getAttribute('aria-checked')).toBe(
      'true'
    );
    expect(screen.getByText('No stats yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));
    await screen.findByText('Warm Session');
    expect(screen.getByText('40 kg × 10')).toBeTruthy();
    expect(screen.queryByText('No history yet')).toBeNull();
    expect(screen.getByText('W')).toBeTruthy();
  });

  it('opens either workout of a local day from its own History card', async () => {
    const sameDay = { ...mockExercise, id: 'ex-same-day', name: 'Same Day' };
    const start = new Date(2026, 11, 30, 8).getTime();
    mockLoadForExercise.mockResolvedValue({
      bodyWeightKg: 0,
      exercise: {
        id: 'ex-same-day',
        name: 'Same Day',
        trackingType: 'weight_reps',
        equipmentType: 'barbell',
        muscles: [],
      },
      workouts: [
        workout('log-morning', 'Morning Push', start, 'ex-same-day', [
          set('m1', 60, 8),
          set('m2', 65, 8),
        ]),
        workout('log-evening', 'Evening Push', start + 10 * 60 * 60 * 1000, 'ex-same-day', [
          set('e1', 70, 6),
        ]),
      ],
    });
    const first = render(
      <ViewExerciseModal visible onClose={jest.fn()} exercise={sameDay as never} />
    );

    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));
    await screen.findByText('Morning Push');

    const morningCard = screen.getByRole('button', { name: 'Open Morning Push' });
    const eveningCard = screen.getByRole('button', { name: 'Open Evening Push' });
    expect(within(morningCard).getByText('60 kg × 8')).toBeTruthy();
    expect(within(morningCard).getByText('65 kg × 8')).toBeTruthy();
    expect(within(morningCard).queryByText('70 kg × 6')).toBeNull();
    expect(
      within(within(morningCard).getByTestId('exercise-history-set-m2')).getByTestId(
        'exercise-history-record-cup'
      )
    ).toBeTruthy();
    expect(within(eveningCard).getByText('70 kg × 6')).toBeTruthy();
    expect(within(eveningCard).queryByText('60 kg × 8')).toBeNull();
    expect(
      within(within(eveningCard).getByTestId('exercise-history-set-e1')).getByTestId(
        'exercise-history-record-cup'
      )
    ).toBeTruthy();

    fireEvent.click(morningCard);
    expect(screen.getByTestId('past-workout-detail').getAttribute('data-workout')).toBe(
      'log-morning'
    );

    first.unmount();
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={sameDay as never} />);
    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Open Evening Push' }));
    expect(screen.getByTestId('past-workout-detail').getAttribute('data-workout')).toBe(
      'log-evening'
    );
  });

  it('shows 20 days at a time and loads the next page', async () => {
    const exercise = { ...mockExercise, id: 'ex-many', name: 'Many' };
    const workouts = Array.from({ length: 25 }, (_, index) => {
      const day = index + 1;
      return workout(
        `log-${day}`,
        `Workout ${day}`,
        new Date(2026, 11, day, 10).getTime(),
        'ex-many',
        [set(`m${day}`, 50, 5)]
      );
    });
    mockLoadForExercise.mockResolvedValue({
      bodyWeightKg: 0,
      exercise: {
        id: 'ex-many',
        name: 'Many',
        trackingType: 'weight_reps',
        equipmentType: 'barbell',
        muscles: [],
      },
      workouts,
    });
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={exercise as never} />);

    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'History' }));
    await screen.findByText('Workout 25');
    expect(screen.getAllByText(/^Workout \d+$/)).toHaveLength(20);
    expect(screen.queryByText('Workout 1')).toBeNull();

    fireEvent.click(screen.getByTestId('exercise-history-load-more'));
    expect(screen.getAllByText(/^Workout \d+$/)).toHaveLength(25);
    expect(screen.getByText('Workout 1')).toBeTruthy();
  });
});

describe('ViewExerciseModal empty, error and instructions', () => {
  it('opens a never-done exercise on Instructions and shows empty states in the other tabs', async () => {
    const fresh = { ...mockExercise, id: 'ex-new', name: 'New Lift' };
    mockLoadForExercise.mockResolvedValue({
      bodyWeightKg: 0,
      exercise: {
        id: 'ex-new',
        name: 'New Lift',
        trackingType: 'weight_reps',
        equipmentType: 'barbell',
        muscles: [],
      },
      workouts: [],
    });
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={fresh as never} />);

    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Instructions' }).getAttribute('aria-checked')).toBe(
        'true'
      )
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Summary' }));
    await screen.findByText('No stats yet');
    expect(screen.getByText('See instructions')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'History' }));
    await screen.findByText('No history yet');

    fireEvent.click(screen.getByRole('button', { name: 'See instructions' }));
    expect(screen.getByRole('radio', { name: 'Instructions' }).getAttribute('aria-checked')).toBe(
      'true'
    );
  });

  it('shows an error state and retries', async () => {
    mockLoadForExercise.mockRejectedValueOnce(new Error('boom'));
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText("Couldn't load the data");
    mockLoadForExercise.mockResolvedValueOnce(benchDataset());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Your records')).toBeTruthy();
  });

  it('keeps the exercise details and templates in Instructions', async () => {
    mockLoadForExercise.mockResolvedValue(benchDataset());
    render(<ViewExerciseModal visible onClose={jest.fn()} exercise={mockExercise as never} />);

    await screen.findByText('Your records');
    fireEvent.click(screen.getByRole('radio', { name: 'Instructions' }));

    expect(screen.getByRole('button', { name: 'Watch technique' })).toBeTruthy();
    expect(screen.getByText('Press the bar with control.')).toBeTruthy();
    expect(screen.getByTestId('aliases-section')).toBeTruthy();
    expect(screen.getByTestId('settings-section')).toBeTruthy();
    expect(screen.getByTestId('restriction-section')).toBeTruthy();
    expect(screen.getByTestId('fact-chips').textContent).toContain('Chest');
    expect(mockFactState).toEqual(
      expect.arrayContaining([
        { caption: 'Exercise type', value: 'Weight and reps', tone: 'lilac' },
      ])
    );
    await screen.findByText('Not used in any workout yet.');
  });
});
