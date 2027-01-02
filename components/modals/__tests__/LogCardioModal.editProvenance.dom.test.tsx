import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { LogCardioModal } from '@/components/modals/LogCardioModal';
import { CardioLogService } from '@/database/services/CardioLogService';

jest.setTimeout(30000);

let mockUnits: 'metric' | 'imperial' = 'metric';
let mockEnergyUnit: 'kcal' | 'kj' = 'kcal';

jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits, connectHealthData: false, writeHealthWorkouts: false }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: (v: number) => String(v) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => {
    const isKj = mockEnergyUnit === 'kj';
    return {
      energyUnit: mockEnergyUnit,
      formatEnergyWithUnit: (kcal: number) => `${kcal} ${isKj ? 'kJ' : 'kcal'}`,
      toDisplay: (kcal: number) => (isKj ? kcal * 4.184 : kcal),
      fromDisplay: (value: number) => (isKj ? value / 4.184 : value),
      unitLabel: isKj ? 'kJ' : 'kcal',
    };
  },
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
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
    create: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/services/ActivityUsageService', () => ({
  ActivityUsageService: { listMostUsed: jest.fn(async () => []) },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: jest.fn(async () => 70) },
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
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button onClick={onPress}>{title}</button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) => (
    <input value={value} onChange={(event) => onChangeText(event.target.value)} />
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
  Chip: ({ label, onPress }: { label: string; onPress?: () => void }) => (
    <button onClick={onPress}>{label}</button>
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
    value,
    onChangeValue,
    onIncrement,
    onDecrement,
  }: {
    label: string;
    value: number;
    onChangeValue?: (value: number) => void;
    onIncrement: () => void;
    onDecrement: () => void;
  }) => (
    <div>
      <span>{label}</span>
      <span data-testid={label}>{value}</span>
      {onChangeValue ? (
        <input
          aria-label={`set ${label}`}
          value={value}
          onChange={(event) => onChangeValue(Number(event.target.value))}
        />
      ) : null}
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
jest.mock('@/components/theme/StepperInput', () => ({
  StepperInput: ({
    label,
    value,
    onChangeValue,
    onIncrement,
    onDecrement,
  }: {
    label: string;
    value: number;
    onChangeValue?: (value: number) => void;
    onIncrement?: () => void;
    onDecrement?: () => void;
  }) => (
    <div>
      <div data-testid={label}>{value}</div>
      {onChangeValue ? (
        <input
          aria-label={`set ${label}`}
          value={value}
          onChange={(event) => onChangeValue(Number(event.target.value))}
        />
      ) : null}
      {onIncrement ? <button aria-label={`increase ${label}`} onClick={onIncrement} /> : null}
      {onDecrement ? <button aria-label={`decrease ${label}`} onClick={onDecrement} /> : null}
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

const updateCardioSession = CardioLogService.updateCardioSession as jest.Mock;

const PAST_END = new Date(2026, 0, 10, 9, 30, 0, 0);

type EditLogProps = NonNullable<React.ComponentProps<typeof LogCardioModal>['editLog']>;
type EditLogWithProvenance = EditLogProps & {
  caloriesSource?: 'app_estimate' | 'override' | null;
  caloriesEstimateWeightKg?: number | null;
};

function buildEditLog(overrides: Partial<EditLogWithProvenance> = {}): EditLogWithProvenance {
  return {
    workoutId: 'log-1',
    activity: 'run',
    workoutName: 'Run',
    durationS: 1800,
    startedAt: PAST_END.getTime() - 1800 * 1000,
    distanceM: 5000,
    effort: null,
    caloriesBurned: 387,
    treadmill: false,
    caloriesSource: 'app_estimate',
    caloriesEstimateWeightKg: 70,
    ...overrides,
  };
}

function renderEditLog(overrides: Partial<EditLogWithProvenance> = {}) {
  render(<LogCardioModal visible onClose={jest.fn()} editLog={buildEditLog(overrides)} />);
}

async function saveAndGetPayload() {
  fireEvent.click(screen.getByTestId('cardio-save'));
  await waitFor(() => expect(updateCardioSession).toHaveBeenCalledTimes(1));
  return updateCardioSession.mock.calls[0][1] as Record<string, unknown>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUnits = 'metric';
  mockEnergyUnit = 'kcal';
  updateCardioSession.mockResolvedValue(undefined);
});

describe('LogCardioModal edit calorie provenance', () => {
  it.each(['kcal', 'kj'] as const)(
    'keeps an untouched app-estimated walk or run as an estimate in %s',
    async (unit) => {
      mockEnergyUnit = unit;
      renderEditLog();

      const payload = await saveAndGetPayload();

      expect(payload.caloriesOverride).toBeUndefined();
      expect(payload).toMatchObject({ durationS: 1800, distanceM: 5000 });
    }
  );

  it.each(['kcal', 'kj'] as const)(
    'keeps an untouched app-estimated sport as an estimate in %s',
    async (unit) => {
      mockEnergyUnit = unit;
      renderEditLog({
        activity: 'padel',
        workoutName: 'Pádel',
        durationS: 5400,
        startedAt: PAST_END.getTime() - 5400 * 1000,
        distanceM: null,
        effort: 'hard',
        caloriesBurned: 620,
      });

      const payload = await saveAndGetPayload();

      expect(payload.caloriesOverride).toBeUndefined();
      expect(payload).toMatchObject({ durationS: 5400, effort: 'hard' });
    }
  );

  it('treats a number entered by the person as an override even when it equals the estimate', async () => {
    renderEditLog();

    fireEvent.click(screen.getByLabelText('increase cardio.watchCalories'));
    fireEvent.click(screen.getByLabelText('decrease cardio.watchCalories'));
    const payload = await saveAndGetPayload();

    expect(payload.caloriesOverride).toBe(387);
  });

  it('treats an entered sport calorie number equal to the estimate as an override', async () => {
    renderEditLog({
      activity: 'padel',
      workoutName: 'Pádel',
      durationS: 5400,
      startedAt: PAST_END.getTime() - 5400 * 1000,
      distanceM: null,
      effort: 'hard',
      caloriesBurned: 620,
    });

    fireEvent.click(screen.getByLabelText('increase cardio.estimatedCalories'));
    fireEvent.click(screen.getByLabelText('decrease cardio.estimatedCalories'));
    const payload = await saveAndGetPayload();

    expect(payload.caloriesOverride).toBe(620);
  });

  it('converts an entered kJ number back to kcal as an override', async () => {
    mockEnergyUnit = 'kj';
    renderEditLog();

    expect(screen.getByTestId('cardio.watchCalories').textContent).toBe('1619');
    fireEvent.click(screen.getByLabelText('increase cardio.watchCalories'));
    const payload = await saveAndGetPayload();

    expect(payload.caloriesOverride).toBe(389);
  });

  it.each([
    ['watch override', { caloriesSource: 'override' as const, caloriesBurned: 410 }, 410],
    ['legacy walk or run', { caloriesSource: null, caloriesBurned: 387 }, 387],
  ])('keeps %s calories supplied on an untouched edit', async (_label, overrides, expected) => {
    renderEditLog(overrides);

    const payload = await saveAndGetPayload();

    expect(payload.caloriesOverride).toBe(expected);
  });

  it.each([
    ['override', { caloriesSource: 'override' as const, caloriesBurned: 450 }, 450],
    ['legacy', { caloriesSource: null, caloriesBurned: 620 }, 620],
  ])(
    'keeps %s sport calories supplied on an untouched edit',
    async (_label, overrides, expected) => {
      renderEditLog({
        activity: 'padel',
        workoutName: 'Pádel',
        durationS: 5400,
        startedAt: PAST_END.getTime() - 5400 * 1000,
        distanceM: null,
        effort: 'hard',
        ...overrides,
      });

      const payload = await saveAndGetPayload();

      expect(payload.caloriesOverride).toBe(expected);
    }
  );
});
