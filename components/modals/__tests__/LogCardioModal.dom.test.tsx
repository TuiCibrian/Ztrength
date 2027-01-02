import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ActivityUsageService } from '@/database/services/ActivityUsageService';
import { CardioLogService } from '@/database/services/CardioLogService';
import { CustomActivityService } from '@/database/services/CustomActivityService';
import { LogCardioModal } from '@/components/modals/LogCardioModal';

let mockUnits: 'metric' | 'imperial' = 'metric';
const mockShowSnackbar = jest.fn();

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'cardio.saved') {
        return `${key}:${String(options?.name)}`;
      }

      if (key === 'cardio.durationMinutes') {
        return `${String(options?.minutes)} min`;
      }

      if (key === 'cardio.durationHoursMinutes') {
        return `${String(options?.hours)} h ${String(options?.minutes)} min`;
      }

      if (key === 'cardio.durationHours') {
        return `${String(options?.hours)} h`;
      }

      if (key === 'cardio.lastTime') {
        return `lastTime:${String(options?.value)}`;
      }

      return key;
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits, connectHealthData: false, writeHealthWorkouts: false }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: (v: number) => String(v) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (kcal: number) => `${kcal} kcal`,
    toDisplay: (kcal: number) => kcal,
    fromDisplay: (value: number) => value,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/CardioLogService', () => ({
  CardioLogService: {
    logCardioSession: jest.fn(async () => undefined),
    updateCardioSession: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/services/CustomActivityService', () => ({
  CustomActivityService: {
    list: jest.fn(async () => []),
    create: jest.fn(async (input: { name: string; drawing: string; intensity: string }) => ({
      id: 'custom-1',
      ...input,
    })),
  },
}));
jest.mock('@/database/services/ActivityUsageService', () => ({
  ActivityUsageService: { listMostUsed: jest.fn(async () => []) },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn(async () => 0) },
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children, testID }: { children?: React.ReactNode; testID?: string }) => (
    <div data-testid={testID}>{children}</div>
  ),
}));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({ title, children }: { title?: string; children: React.ReactNode }) => (
    <div>
      {title ? <div>{title}</div> : null}
      {children}
    </div>
  ),
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({
    title,
    subtitle,
    onPress,
    testID,
  }: {
    title: string;
    subtitle?: string;
    onPress: () => void;
    testID?: string;
  }) => (
    <button data-testid={testID} onClick={onPress}>
      {title}
      {subtitle ? <span>{subtitle}</span> : null}
    </button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    placeholder,
    value,
    onChangeText,
    testID,
  }: {
    placeholder?: string;
    value: string;
    onChangeText: (text: string) => void;
    testID?: string;
  }) => (
    <input
      data-testid={testID}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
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
    <div>
      {options.map((option) => (
        <button
          key={option.value}
          aria-pressed={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected?: boolean;
    onPress?: () => void;
  }) => (
    <button aria-pressed={selected} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    testID?: string;
  }) => <button aria-label={accessibilityLabel} data-testid={testID} onClick={onPress} />,
}));
jest.mock('@/components/theme/StepperInlineInput', () => ({
  StepperInlineInput: ({
    label,
    subtitle,
    value,
    onIncrement,
    onDecrement,
  }: {
    label: string;
    subtitle?: string;
    value: number;
    onIncrement: () => void;
    onDecrement: () => void;
  }) => (
    <div>
      <span>{label}</span>
      {subtitle ? <span>{subtitle}</span> : null}
      <span data-testid={label}>{value}</span>
      <button aria-label={`increase ${label}`} onClick={onIncrement} />
      <button aria-label={`decrease ${label}`} onClick={onDecrement} />
    </div>
  ),
}));
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/StepperInput', () => ({
  StepperInput: ({
    label,
    value,
    onChangeValue,
  }: {
    label: string;
    value: number;
    onChangeValue?: (value: number) => void;
  }) => (
    <div>
      <div data-testid={label}>{value}</div>
      {onChangeValue ? (
        <button aria-label={`increase ${label}`} onClick={() => onChangeValue(value + 1)} />
      ) : null}
    </div>
  ),
}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('@/components/theme/ToggleInput', () => ({
  ToggleInput: ({ items }: { items: { key: string; label: string }[] }) => (
    <div>
      {items.map((item) => (
        <span key={item.key}>{item.label}</span>
      ))}
    </div>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ label }: { label?: string }) => <div>{label ?? ''}</div>,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: ({ label }: { label?: string }) => <div>{label ?? ''}</div>,
}));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));

const logCardioSession = CardioLogService.logCardioSession as jest.Mock;
const updateCardioSession = CardioLogService.updateCardioSession as jest.Mock;
const listCustomActivities = CustomActivityService.list as jest.Mock;
const createCustomActivity = CustomActivityService.create as jest.Mock;
const listMostUsed = ActivityUsageService.listMostUsed as jest.Mock;

const PAST_END = new Date(2026, 0, 10, 9, 30, 0, 0);

function renderModal(props: Partial<React.ComponentProps<typeof LogCardioModal>> = {}) {
  render(<LogCardioModal visible onClose={jest.fn()} {...props} />);
}

async function openSport(testId: string) {
  renderModal();
  fireEvent.click(await screen.findByTestId(testId));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  const weightService = jest.requireMock('@/database/services/UserMetricService') as {
    UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
  };
  weightService.UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(0);
  listCustomActivities.mockResolvedValue([]);
  listMostUsed.mockResolvedValue([]);
  logCardioSession.mockResolvedValue(undefined);
  updateCardioSession.mockResolvedValue(undefined);
});

describe('LogCardioModal', () => {
  it('shows the metric distance from initial metres', () => {
    mockUnits = 'metric';
    renderModal({
      initial: { activity: 'run', distanceM: 4828.032, durationS: null, endedAt: PAST_END },
    });

    const shown = Number(screen.getByTestId('cardio.distanceInput').textContent);
    expect(shown).toBeCloseTo(4.828032, 6);
  });

  it('shows the imperial distance from initial metres', () => {
    mockUnits = 'imperial';
    renderModal({
      initial: { activity: 'run', distanceM: 4828.032, durationS: null, endedAt: PAST_END },
    });

    const shown = Number(screen.getByTestId('cardio.distanceInput').textContent);
    expect(shown).toBeCloseTo(3, 6);
  });

  it('splits initial durationS into hours, minutes and seconds', () => {
    renderModal({
      initial: { activity: 'walk', distanceM: 5000, durationS: 3900, endedAt: PAST_END },
    });

    expect(screen.getByTestId('cardio.hours').textContent).toBe('1');
    expect(screen.getByTestId('cardio.minutes').textContent).toBe('5');
    expect(screen.getByTestId('cardio.seconds').textContent).toBe('0');
  });

  it.each([
    ['distance', null, 1800],
    ['duration', 5000, null],
    ['both', null, null],
  ] as const)(
    'shows the missing distance and time when %s was not said',
    (missing, distanceM, durationS) => {
      renderModal({ initial: { activity: 'run', distanceM, durationS, endedAt: PAST_END } });

      if (distanceM === null) {
        expect(screen.getByTestId('cardio.distanceInput').textContent).toBe('0');
      }
      if (durationS === null) {
        expect(screen.getByTestId('cardio.minutes').textContent).toBe('0');
      }

      const save = screen.getByText('cardio.save');
      expect((save as HTMLButtonElement).disabled).toBe(true);
      expect(screen.getByText('cardio.needsDistanceAndTime')).toBeTruthy();
      expect(logCardioSession).not.toHaveBeenCalled();
    }
  );

  it('clears the missing-values message as soon as the draft becomes valid', () => {
    renderModal({
      initial: { activity: 'run', distanceM: 5000, durationS: null, endedAt: PAST_END },
    });
    expect(screen.getByText('cardio.needsDistanceAndTime')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.minutes' }));

    expect(screen.queryByText('cardio.needsDistanceAndTime')).toBeNull();
    expect((screen.getByText('cardio.save') as HTMLButtonElement).disabled).toBe(false);
  });

  it('saves a valid initial log with its exact distance, duration, activity and end time', async () => {
    renderModal({
      initial: { activity: 'walk', distanceM: 5000, durationS: 1800, endedAt: PAST_END },
    });

    fireEvent.click(screen.getByText('cardio.save'));

    await waitFor(() => expect(logCardioSession).toHaveBeenCalledTimes(1));
    expect(logCardioSession).toHaveBeenCalledWith(
      expect.objectContaining({
        activity: 'walk',
        distanceM: 5000,
        durationS: 1800,
        endedAt: PAST_END.getTime(),
      })
    );
  });

  it('opens the activity list, searches and logs a walk or run keeping its present form', async () => {
    renderModal();
    expect(await screen.findByPlaceholderText('cardio.searchPlaceholder')).toBeTruthy();
    expect(screen.getByText('cardio.createOwn')).toBeTruthy();
    expect(screen.getByText('cardio.all')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('cardio.searchPlaceholder'), {
      target: { value: 'padel' },
    });
    expect(screen.getByTestId('activity-row-sport-padel')).toBeTruthy();
    expect(screen.queryByTestId('activity-row-sport-run')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('cardio.searchPlaceholder'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByTestId('activity-row-sport-run'));

    expect(screen.getByTestId('cardio.distanceInput')).toBeTruthy();
    expect(screen.getByText('cardio.treadmill')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.distanceInput' }));
    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.minutes' }));
    fireEvent.click(screen.getByText('cardio.save'));

    await waitFor(() => expect(logCardioSession).toHaveBeenCalledTimes(1));
    expect(logCardioSession).toHaveBeenCalledWith(
      expect.objectContaining({
        activity: 'run',
        distanceM: 1000,
        durationS: 60,
      })
    );
  });

  it('starts a blank walk or run form only after choosing it', async () => {
    renderModal();
    fireEvent.click(await screen.findByTestId('activity-row-sport-run'));

    expect(screen.getByTestId('cardio.distanceInput').textContent).toBe('0');
    expect(screen.getByTestId('cardio.minutes').textContent).toBe('0');
    expect((screen.getByText('cardio.save') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.distanceInput' }));
    expect((screen.getByText('cardio.save') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.minutes' }));
    expect((screen.getByText('cardio.save') as HTMLButtonElement).disabled).toBe(false);
  });

  it('logs another sport with duration, effort, start, edited calories and optional distance', async () => {
    const weightService = jest.requireMock('@/database/services/UserMetricService') as {
      UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
    };
    weightService.UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(70);
    const before = Date.now();
    await openSport('activity-row-sport-padel');

    expect(screen.getByTestId('activity-duration').textContent).toBe('30 min');
    expect(screen.getByText('cardio.effort')).toBeTruthy();
    expect(screen.getByText('cardio.started')).toBeTruthy();
    expect(screen.getByText('cardio.estimatedCalories')).toBeTruthy();
    expect(screen.getByText('cardio.estimatedCaloriesHint')).toBeTruthy();
    expect(screen.getByText('cardio.distanceOptional')).toBeTruthy();
    expect(screen.getByText('cardio.activityFootnote')).toBeTruthy();

    fireEvent.click(screen.getByTestId('activity-duration-increase'));
    expect(screen.getByTestId('activity-duration').textContent).toBe('35 min');
    fireEvent.click(screen.getByText('workout.activity.effort.hard'));
    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.distanceOptional' }));
    fireEvent.click(screen.getByRole('button', { name: 'increase cardio.estimatedCalories' }));

    fireEvent.click(screen.getByText('cardio.save'));
    await waitFor(() => expect(logCardioSession).toHaveBeenCalledTimes(1));
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'cardio.saved:workout.activity.sports.padel'
    );
    const saved = logCardioSession.mock.calls[0][0];
    expect(saved).toMatchObject({
      activity: 'padel',
      durationS: 35 * 60,
      workoutName: 'workout.activity.sports.padel',
      effort: 'hard',
      caloriesOverride: 310,
      distanceM: 500,
    });
    expect(saved.startedAt).toBeGreaterThanOrEqual(before - 35 * 60_000 - 1_000);
    expect(saved.startedAt).toBeLessThanOrEqual(Date.now() - 35 * 60_000 + 5_000);
  });

  it('lists most used activities with their last time and values', async () => {
    listMostUsed.mockResolvedValue([
      {
        key: 'padel\u0000Pádel',
        activity: 'padel',
        name: 'Pádel',
        effort: 'hard',
        count: 3,
        lastDurationS: 5400,
        lastDistanceM: null,
      },
    ]);
    renderModal();

    expect(await screen.findByText('cardio.mostUsed')).toBeTruthy();
    expect(screen.getByText('Pádel')).toBeTruthy();
    expect(screen.getByText('lastTime:90 min')).toBeTruthy();
  });

  it('creates a custom activity and goes to its log form', async () => {
    renderModal();
    fireEvent.click(await screen.findByText('cardio.createOwn'));

    fireEvent.change(screen.getByPlaceholderText('common.name'), {
      target: { value: 'My sport' },
    });
    fireEvent.click(screen.getByText('workout.activity.sports.padel'));
    fireEvent.click(screen.getByText('workout.activity.effort.hard'));
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(createCustomActivity).toHaveBeenCalledTimes(1));
    expect(createCustomActivity).toHaveBeenCalledWith({
      name: 'My sport',
      drawing: 'padel',
      intensity: 'hard',
    });
    expect(await screen.findByText('cardio.effort')).toBeTruthy();
  });

  it('shows an error with retry when the catalogue fails to load', async () => {
    listCustomActivities.mockRejectedValueOnce(new Error('boom'));
    renderModal();

    expect(await screen.findByText('cardio.loadError')).toBeTruthy();
    expect(screen.getByTestId('activity-catalog-retry')).toBeTruthy();
  });

  it('edits an existing sport log from history', async () => {
    const weightService = jest.requireMock('@/database/services/UserMetricService') as {
      UserMetricService: { getUserBodyWeightKgForVolume: jest.Mock };
    };
    weightService.UserMetricService.getUserBodyWeightKgForVolume.mockResolvedValue(70);
    renderModal({
      editLog: {
        workoutId: 'log-1',
        activity: 'padel',
        workoutName: 'Pádel',
        durationS: 5400,
        startedAt: PAST_END.getTime() - 5400 * 1000,
        distanceM: null,
        effort: 'normal',
        caloriesBurned: 620,
        treadmill: false,
      },
    });

    expect(screen.getByTestId('activity-duration').textContent).toBe('1 h 30 min');
    fireEvent.click(screen.getByText('workout.activity.effort.hard'));
    fireEvent.click(screen.getByText('cardio.save'));

    await waitFor(() => expect(updateCardioSession).toHaveBeenCalledTimes(1));
    expect(updateCardioSession).toHaveBeenCalledWith(
      'log-1',
      expect.objectContaining({
        durationS: 5400,
        effort: 'hard',
        caloriesOverride: 620,
      })
    );
    expect(logCardioSession).not.toHaveBeenCalled();
  });
});
