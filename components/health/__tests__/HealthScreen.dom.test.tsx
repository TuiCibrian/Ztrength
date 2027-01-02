import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import HealthRoute from '@/app/app/health';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { HealthReadingItem } from '@/utils/healthReadings';
import { getTimezoneAt } from '@/utils/timezone';

const mockList = jest.fn();
const mockSync = jest.fn(async () => ({ imported: 0 }));
const mockSupported = jest.fn(() => true);
const mockRequestPermission = jest.fn(async () => true);
const mockSet = jest.fn(async () => {});
const mockShowSnackbar = jest.fn();
const mockObserved: Record<string, unknown> = {
  glucose_unit: 'mgdl',
  read_health_blood_pressure: false,
  read_health_glucose: false,
  read_health_resting_pulse: false,
};

jest.mock('@/database/services/HealthReadingService', () => ({
  HealthReadingService: {
    list: (...args: unknown[]) => mockList(...args),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    undoDelete: jest.fn(),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: (...args: unknown[]) => mockSet(...args) },
}));
jest.mock('@/services/healthReadingsSync', () => ({
  syncHealthReadings: (...args: unknown[]) => mockSync(...args),
}));
jest.mock('@/services/healthReadings', () => ({
  isHealthReadingSupported: () => mockSupported(),
  requestHealthReadingPermission: (...args: unknown[]) => mockRequestPermission(...args),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useObservedSetting', () => ({
  useObservedSetting: (setting: { type: string }) => ({
    value: mockObserved[setting.type],
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
    formatDecimal: (value: number, digits: number) => String(Number(value.toFixed(digits))),
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => {
  const { enUS } = jest.requireActual('date-fns/locale/en-US');
  return { useDateFnsLocale: () => enUS };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    const { useEffect } = require('react');
    useEffect(callback, [callback]);
  },
}));
jest.mock('lucide-react-native', () => new Proxy({ __esModule: true }, { get: () => () => null }));
jest.mock('react-i18next', () => {
  const translations: Record<string, string> = {
    'health.title': 'Health',
    'health.add': 'Add reading',
    'health.settings.open': 'Health settings',
    'health.settings.title': 'Health settings',
    'health.settings.glucoseUnit': 'Glucose units',
    'health.settings.healthConnect': 'Health Connect',
    'health.settings.healthConnectHint': 'Off until you turn each kind on.',
    'health.kinds.blood_pressure': 'Blood pressure',
    'health.kinds.glucose': 'Glucose',
    'health.kinds.resting_pulse': 'Resting pulse',
    'health.units.pressure': 'mmHg',
    'health.units.pulse': 'ppm',
    'health.units.glucoseMgdl': 'mg/dl',
    'health.units.glucoseMmol': 'mmol/l',
    'health.moments.fasting': 'Fasting',
    'health.moments.before_eating': 'Before eating',
    'health.moments.after_eating': 'After eating',
    'health.moments.other': 'Other',
    'health.when.today': 'today {{time}}',
    'health.when.yesterday': 'yesterday {{time}}',
    'health.when.date': '{{date}}, {{time}}',
    'health.when.dayToday': 'today',
    'health.when.dayYesterday': 'yesterday',
    'health.average': 'avg {{value}}',
    'health.emptyKind': 'No readings yet',
    'health.loadError': 'Could not load your readings',
    'health.pressureMeta': '{{unit}}, {{when}}',
    'health.withMoment': '{{moment}}, {{when}}',
    'health.pulseFromWatch': 'From the watch, {{day}}',
    'health.chart.a11y': '{{kind}} chart',
    'health.disclaimer':
      'Ztrength stores the numbers and does not interpret them. Ask your doctor.',
    'healthConnect.permissionsDenied': 'Health Connect permissions were denied',
    'healthConnect.activities.saveError': 'Could not save the change',
    'errors.somethingWentWrong': 'Something went wrong',
    'common.loading': 'Loading...',
  };
  const t = (key: string, values?: Record<string, unknown>) => {
    let text = translations[key] ?? key;
    for (const [name, value] of Object.entries(values ?? {})) {
      text = text.replace(`{{${name}}}`, String(value));
    }

    return text;
  };
  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({ t, i18n: { language: 'en-US', resolvedLanguage: 'en-US' } }),
  };
});
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {actions}
    </div>
  ),
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ area, children }: { area: string; children?: React.ReactNode }) => (
    <div data-testid={`gate-${area}`}>{children}</div>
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
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    accessibilityLabel?: string;
  }) =>
    onPress ? (
      <button type="button" aria-label={accessibilityLabel} onClick={onPress}>
        {children}
      </button>
    ) : (
      <div>{children}</div>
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
    onButtonPress: () => void;
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      <button type="button" onClick={onButtonPress}>
        retry
      </button>
    </div>
  ),
}));
jest.mock('@/components/health/HealthLineChart', () => ({
  HealthLineChart: ({
    testID,
    accessibilityLabel,
  }: {
    testID?: string;
    accessibilityLabel: string;
  }) => <div data-testid={testID} aria-label={accessibilityLabel} />,
}));
jest.mock('@/components/health/HealthReadingModal', () => ({
  HealthReadingModal: ({ visible, mode }: { visible: boolean; mode: string }) =>
    visible ? <div data-testid="health-reading-modal">{mode}</div> : null,
}));
jest.mock('@/components/health/HealthHistoryModal', () => ({
  HealthHistoryModal: ({
    visible,
    kind,
    readings,
  }: {
    visible: boolean;
    kind: string;
    readings: unknown[];
  }) =>
    visible ? <div data-testid="health-history-modal">{`${kind}:${readings.length}`}</div> : null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    headerRight,
    children,
  }: {
    visible: boolean;
    title: string;
    headerRight?: React.ReactNode;
    children?: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid="full-screen-modal">
        <h2>{title}</h2>
        {headerRight}
        {children}
      </div>
    ) : null,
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
          data-testid={`segment-${option.value}`}
          aria-pressed={value === option.value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/theme/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
      disabled?: boolean;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          data-testid={`toggle-${item.key}`}
          aria-pressed={item.value}
          disabled={item.disabled}
          onClick={() => item.onValueChange(!item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  ),
}));

function row(item: Omit<HealthReadingItem, 'timezone'> & { timezone?: string }) {
  const { timezone, ...plain } = item;
  return {
    id: item.id,
    kind: item.kind,
    measuredAt: item.measuredAt,
    timezone: timezone ?? getTimezoneAt(item.measuredAt),
    source: item.source,
    getDecrypted: async () => ({
      systolic: item.systolic,
      diastolic: item.diastolic,
      value: item.value,
      context: item.context,
      note: item.note,
    }),
  };
}

function atToday(hour: number, minute: number, daysAgo = 0) {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    hour,
    minute,
    0,
    0
  ).getTime();
}

const pressureSystolic = [121, 119, 123, 121, 126, 122, 124];
const pressureDiastolic = [78, 77, 80, 79, 82, 78, 80];
const pressureRows = pressureSystolic.map((systolic, index) =>
  row({
    id: `bp-${index}`,
    kind: 'blood_pressure',
    measuredAt: atToday(8, 10, index),
    source: 'manual',
    systolic,
    diastolic: pressureDiastolic[index],
  })
);

const READING_ROWS = [
  ...pressureRows,
  row({
    id: 'glu-1',
    kind: 'glucose',
    measuredAt: atToday(8, 15),
    source: 'health',
    value: 94,
    context: 'fasting',
  }),
  row({
    id: 'pulse-1',
    kind: 'resting_pulse',
    measuredAt: atToday(8, 20),
    source: 'health',
    value: 58,
  }),
];

beforeEach(() => {
  jest.clearAllMocks();
  mockObserved.glucose_unit = 'mgdl';
  mockObserved.read_health_blood_pressure = false;
  mockObserved.read_health_glucose = false;
  mockObserved.read_health_resting_pulse = false;
  mockSupported.mockReturnValue(true);
  mockRequestPermission.mockResolvedValue(true);
  mockSync.mockResolvedValue({ imported: 0 });
  mockSet.mockResolvedValue(undefined);
  mockList.mockResolvedValue([]);
});

describe('HealthScreen', () => {
  it('keeps the note visible while loading and when there are no readings', async () => {
    let resolveList: (value: unknown[]) => void = () => {};
    mockList.mockReturnValueOnce(
      new Promise<unknown[]>((resolve) => {
        resolveList = resolve;
      })
    );

    render(<HealthRoute />);

    expect(screen.getByText('Loading...')).toBeTruthy();
    expect(screen.getByTestId('health-disclaimer').textContent).toBe(
      'Ztrength stores the numbers and does not interpret them. Ask your doctor.'
    );

    await act(async () => {
      resolveList([]);
    });

    await waitFor(() => expect(screen.getAllByText('No readings yet')).toHaveLength(3));
    expect(screen.getByTestId('health-disclaimer')).toBeTruthy();
  });

  it('shows pressure with its average, glucose with its moment and pulse from Health Connect', async () => {
    mockList.mockResolvedValue(READING_ROWS);

    render(<HealthRoute />);

    await waitFor(() =>
      expect(screen.getByTestId('health-pressure-latest').textContent).toBe('121 / 78')
    );
    expect(screen.getByTestId('health-pressure-average').textContent).toBe('avg 122 / 79');
    expect(screen.getByText(/mmHg, today 8:10/)).toBeTruthy();
    expect(screen.getByTestId('health-pressure-chart').getAttribute('aria-label')).toBe(
      'Blood pressure chart'
    );
    expect(screen.getByTestId('health-glucose-latest').textContent).toBe('94 mg/dl');
    expect(screen.getByText(/Fasting, today 8:15/)).toBeTruthy();
    expect(screen.getByTestId('health-resting_pulse-latest').textContent).toBe('58 ppm');
    expect(screen.getByText('From the watch, today')).toBeTruthy();
    expect(screen.getByTestId('health-disclaimer')).toBeTruthy();
    expect(mockSync).toHaveBeenCalled();
    expect(screen.queryByText(/high|low|normal|warning/i)).toBeNull();
  });

  it('opens the history of the kind that was tapped and adds from the header', async () => {
    mockList.mockResolvedValue(READING_ROWS);
    render(<HealthRoute />);
    await waitFor(() => expect(screen.getByTestId('health-glucose-latest')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/^Glucose, 94 mg\/dl/));
    expect(screen.getByTestId('health-history-modal').textContent).toBe('glucose:1');

    fireEvent.click(screen.getByTestId('health-add'));
    expect(screen.getByTestId('health-reading-modal').textContent).toBe('create');
  });

  it('shows an error with a retry and keeps the note', async () => {
    mockList.mockRejectedValueOnce(new Error('load failed'));
    render(<HealthRoute />);

    await waitFor(() => expect(screen.getByText('Could not load your readings')).toBeTruthy());
    expect(screen.getByTestId('health-disclaimer')).toBeTruthy();

    mockList.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByText('retry'));
    await waitFor(() => expect(screen.getAllByText('No readings yet')).toHaveLength(3));
  });

  it('asks permission only when a kind is turned on, and turns it on only if granted', async () => {
    render(<HealthRoute />);
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByTestId('health-settings-open'));
    expect(screen.getByTestId('full-screen-modal')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-glucose'));
    });

    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(mockRequestPermission).toHaveBeenCalledWith('glucose');
    await waitFor(() => expect(mockSet).toHaveBeenCalledWith(SETTINGS.readHealthGlucose, true));
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
    expect(mockSet).not.toHaveBeenCalledWith(SETTINGS.readHealthBloodPressure, true);
    expect(mockSet).not.toHaveBeenCalledWith(SETTINGS.readHealthRestingPulse, true);
  });

  it('keeps the switch off and warns when the permission is denied', async () => {
    mockRequestPermission.mockResolvedValueOnce(false);
    render(<HealthRoute />);
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByTestId('health-settings-open'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-glucose'));
    });

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        'error',
        'Health Connect permissions were denied'
      )
    );
    expect(mockSet).not.toHaveBeenCalled();
  });

  it('turns a kind off without asking for permission', async () => {
    mockObserved.read_health_resting_pulse = true;
    render(<HealthRoute />);
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByTestId('health-settings-open'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-resting_pulse'));
    });

    await waitFor(() =>
      expect(mockSet).toHaveBeenCalledWith(SETTINGS.readHealthRestingPulse, false)
    );
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });

  it('changes the glucose unit from its own setting', async () => {
    render(<HealthRoute />);
    fireEvent.click(screen.getByTestId('health-settings-open'));
    fireEvent.click(screen.getByTestId('segment-mmoll'));

    await waitFor(() => expect(mockSet).toHaveBeenCalledWith(SETTINGS.glucoseUnit, 'mmoll'));
  });

  it('does not offer Health Connect switches where readings cannot be read', async () => {
    mockSupported.mockReturnValue(false);
    render(<HealthRoute />);
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    expect(mockSync).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('health-settings-open'));
    expect(screen.queryByTestId('toggle-glucose')).toBeNull();
    expect(screen.queryByTestId('toggle-blood_pressure')).toBeNull();
    expect(screen.queryByTestId('toggle-resting_pulse')).toBeNull();
    expect(screen.queryByText('Health Connect')).toBeNull();
    expect(screen.getByTestId('segment-mmoll')).toBeTruthy();
  });
});
