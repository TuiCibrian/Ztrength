import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { HealthHistoryModal } from '@/components/health/HealthHistoryModal';
import type { HealthReadingItem } from '@/utils/healthReadings';
import { getTimezoneAt } from '@/utils/timezone';

const mockDelete = jest.fn(async () => undefined);
const mockUndoDelete = jest.fn(async () => undefined);
const mockRunWithUndo = jest.fn();

jest.mock('@/database/services/HealthReadingService', () => ({
  HealthReadingService: {
    delete: (...args: unknown[]) => mockDelete(...args),
    undoDelete: (...args: unknown[]) => mockUndoDelete(...args),
  },
}));
jest.mock('@/utils/undoSnackbar', () => ({
  runWithUndo: (...args: unknown[]) => mockRunWithUndo(...args),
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
jest.mock('lucide-react-native', () => new Proxy({ __esModule: true }, { get: () => () => null }));
jest.mock('react-i18next', () => {
  const translations: Record<string, string> = {
    'health.kinds.blood_pressure': 'Blood pressure',
    'health.kinds.glucose': 'Glucose',
    'health.kinds.resting_pulse': 'Resting pulse',
    'health.units.pressure': 'mmHg',
    'health.units.pulse': 'ppm',
    'health.units.glucoseMgdl': 'mg/dl',
    'health.units.glucoseMmol': 'mmol/l',
    'health.moments.fasting': 'Fasting',
    'health.when.today': 'today {{time}}',
    'health.when.yesterday': 'yesterday {{time}}',
    'health.when.date': '{{date}}, {{time}}',
    'health.when.dayToday': 'today',
    'health.when.dayYesterday': 'yesterday',
    'health.withMoment': '{{moment}}, {{when}}',
    'health.pulseFromWatch': 'From the watch, {{day}}',
    'health.chart.a11y': '{{kind}} chart',
    'health.emptyKind': 'No readings yet',
    'health.disclaimer':
      'Ztrength stores the numbers and does not interpret them. Ask your doctor.',
    'health.history.menuTitle': 'Reading options',
    'health.history.edit': 'Edit reading',
    'health.history.editDescription': 'Change values, time or note',
    'health.history.delete': 'Delete reading',
    'health.history.deleteDescription': 'Delete this reading',
    'health.history.deleted': 'Reading deleted',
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
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children?: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid="history-host">
        <h1>{title}</h1>
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    items,
  }: {
    visible: boolean;
    title: string;
    items?: { title: string; testID?: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div data-testid="history-menu">
        <h2>{title}</h2>
        {items?.map((item) => (
          <button key={item.title} type="button" data-testid={item.testID} onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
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
  HealthReadingModal: ({
    visible,
    mode,
    reading,
  }: {
    visible: boolean;
    mode: string;
    reading?: { id: string } | null;
  }) =>
    visible ? <div data-testid="edit-reading-modal">{`${mode}:${reading?.id ?? ''}`}</div> : null,
}));

const NOW = new Date();
const TODAY_8_15 = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), 8, 15, 0).getTime();

const glucoseReading: HealthReadingItem = {
  id: 'g1',
  kind: 'glucose',
  measuredAt: TODAY_8_15,
  timezone: getTimezoneAt(TODAY_8_15),
  source: 'health',
  value: 94,
  context: 'fasting',
  note: 'Home',
};

const onClose = jest.fn();
const onChanged = jest.fn();

function renderHistory(readings: HealthReadingItem[] = [glucoseReading]) {
  return render(
    <HealthHistoryModal
      visible
      kind="glucose"
      readings={readings}
      glucoseUnit="mgdl"
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}

let lastUndo: { undo: () => Promise<unknown> } | null = null;

beforeEach(() => {
  jest.clearAllMocks();
  lastUndo = null;
  mockDelete.mockResolvedValue(undefined);
  mockUndoDelete.mockResolvedValue(undefined);
  mockRunWithUndo.mockImplementation(async (params: { undo: () => Promise<unknown> }) => {
    await (params as { run: () => Promise<unknown> }).run();
    lastUndo = params;
    return true;
  });
});

describe('HealthHistoryModal', () => {
  it('shows the chart, the readings and the note without interpreting them', () => {
    renderHistory();

    expect(screen.getByTestId('history-host').textContent).toContain('Glucose');
    expect(screen.getByTestId('health-history-chart').getAttribute('aria-label')).toBe(
      'Glucose chart'
    );
    expect(screen.getByText('94 mg/dl')).toBeTruthy();
    expect(screen.getByText(/Fasting, today 8:15/)).toBeTruthy();
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByTestId('history-host').textContent).toContain(
      'Ztrength stores the numbers and does not interpret them. Ask your doctor.'
    );
  });

  it('opens the edit form for a reading from its row', () => {
    renderHistory();

    fireEvent.click(screen.getByTestId('health-history-row-g1'));
    expect(screen.getByTestId('history-menu')).toBeTruthy();
    fireEvent.click(screen.getByTestId('health-history-edit'));

    expect(screen.getByTestId('edit-reading-modal').textContent).toBe('edit:g1');
  });

  it('deletes a reading and restores it with Undo', async () => {
    renderHistory();

    fireEvent.click(screen.getByTestId('health-history-row-g1'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('health-history-delete'));
    });

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('g1'));
    expect(mockRunWithUndo).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Reading deleted' })
    );
    expect(onChanged).toHaveBeenCalledTimes(1);

    await act(async () => {
      await lastUndo?.undo();
    });

    expect(mockUndoDelete).toHaveBeenCalledWith('g1');
    expect(onChanged).toHaveBeenCalledTimes(2);
  });

  it('shows an empty state when the kind has no readings', () => {
    renderHistory([]);

    expect(screen.getByText('No readings yet')).toBeTruthy();
    expect(screen.queryByTestId('health-history-chart')).toBeNull();
  });
});
