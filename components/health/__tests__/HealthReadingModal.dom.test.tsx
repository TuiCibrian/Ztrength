import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { HealthReadingModal } from '@/components/health/HealthReadingModal';

const mockSave = jest.fn(async () => ({}));
const mockUpdate = jest.fn(async () => ({}));

jest.mock('@/database/services/HealthReadingService', () => ({
  HealthReadingService: {
    save: (...args: unknown[]) => mockSave(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDateFnsLocale', () => {
  const { enUS } = jest.requireActual('date-fns/locale/en-US');
  return { useDateFnsLocale: () => enUS };
});
jest.mock('react-i18next', () => {
  const translations: Record<string, string> = {
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'health.addTitle': 'Add reading',
    'health.editTitle': 'Edit reading',
    'health.kinds.blood_pressure': 'Blood pressure',
    'health.kinds.glucose': 'Glucose',
    'health.kinds.resting_pulse': 'Resting pulse',
    'health.units.glucoseMgdl': 'mg/dl',
    'health.units.glucoseMmol': 'mmol/l',
    'health.units.pulse': 'bpm',
    'health.moments.label': 'Moment',
    'health.moments.fasting': 'Fasting',
    'health.moments.before_eating': 'Before eating',
    'health.moments.after_eating': 'After eating',
    'health.moments.other': 'Other',
    'health.form.kind': 'What did you measure?',
    'health.form.systolic': 'Systolic',
    'health.form.diastolic': 'Diastolic',
    'health.form.glucose': 'Glucose',
    'health.form.pulse': 'Resting pulse',
    'health.form.date': 'Date',
    'health.form.time': 'Time',
    'health.form.note': 'Note',
    'health.form.notePlaceholder': 'Optional',
    'health.form.missingNumber': 'Enter a number.',
    'health.form.typoTitle': 'Check the numbers',
    'health.form.typoMessage': 'Something looks like a typing mistake.',
    'health.form.review': 'Review',
    'health.form.saveAnyway': 'Save anyway',
    'health.form.saveError': 'Could not save the reading',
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
      <div data-testid="health-modal">
        <h1>{title}</h1>
        {headerRight}
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: () => null }));
jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    onClose,
    onConfirm,
    title,
    message,
    confirmLabel,
    cancelLabel,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void | Promise<void>;
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
  }) =>
    visible ? (
      <div data-testid="typo-confirmation">
        <h2>{title}</h2>
        <p>{message}</p>
        <button
          type="button"
          onClick={() => {
            void onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
        <button type="button" onClick={onClose}>
          {cancelLabel}
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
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
    <button type="button" data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/NumericTextField', () => ({
  NumericTextField: ({
    value,
    onChangeText,
    testID,
  }: {
    value: string;
    onChangeText: (text: string) => void;
    testID?: string;
  }) => (
    <input
      data-testid={testID}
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
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    maxLength,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    maxLength?: number;
  }) => (
    <label>
      {label}
      <textarea
        data-testid="health-note"
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
}));
jest.mock('@/components/theme/ListRow', () => ({
  ListRow: ({ title, value }: { title: string; value: string }) => (
    <div>{`${title}: ${value}`}</div>
  ),
}));
jest.mock('@/components/theme/FieldError', () => ({
  FieldError: ({ message }: { message?: string | null }) =>
    message ? <span role="alert">{message}</span> : null,
}));

const onClose = jest.fn();
const onSaved = jest.fn();

function renderModal(overrides: Partial<React.ComponentProps<typeof HealthReadingModal>> = {}) {
  const props: React.ComponentProps<typeof HealthReadingModal> = {
    visible: true,
    mode: 'create',
    initialKind: 'blood_pressure',
    reading: null,
    glucoseUnit: 'mgdl',
    onClose,
    onSaved,
    ...overrides,
  };
  return render(<HealthReadingModal {...props} />);
}

const type = (testID: string, text: string) =>
  fireEvent.change(screen.getByTestId(testID), { target: { value: text } });

async function pressSave() {
  await act(async () => {
    fireEvent.click(screen.getByTestId('health-save'));
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSave.mockResolvedValue({});
  mockUpdate.mockResolvedValue({});
  onClose.mockReset();
  onSaved.mockReset();
});

describe('HealthReadingModal', () => {
  it('saves a manual blood pressure reading', async () => {
    renderModal();
    type('health-input-systolic', '120');
    type('health-input-diastolic', '80');

    await pressSave();

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'blood_pressure',
        systolic: 120,
        diastolic: 80,
        value: null,
        context: null,
        note: null,
        source: 'manual',
        sourceRecordId: null,
        measuredAt: expect.any(Number),
        timezone: expect.any(String),
      })
    );
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('asks about a likely typing mistake and saves it anyway when confirmed', async () => {
    renderModal();
    type('health-input-systolic', '1200');
    type('health-input-diastolic', '80');

    await pressSave();

    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByText('Check the numbers')).toBeTruthy();
    expect(screen.getByText('Something looks like a typing mistake.')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByText('Save anyway'));
    });

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({ systolic: 1200, diastolic: 80 })
    );
  });

  it('stops for review without saving when the typo is not confirmed', async () => {
    renderModal();
    type('health-input-systolic', '1200');
    type('health-input-diastolic', '80');

    await pressSave();
    fireEvent.click(screen.getByText('Review'));

    expect(screen.queryByTestId('typo-confirmation')).toBeNull();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('asks for missing numbers and saves nothing', async () => {
    renderModal();

    await pressSave();

    expect(screen.getAllByText('Enter a number.')).toHaveLength(2);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('saves glucose in mmol/l as mg/dl with its moment and note', async () => {
    renderModal({ glucoseUnit: 'mmoll' });
    fireEvent.click(screen.getByTestId('segment-glucose'));
    type('health-input-value', '5,2');
    fireEvent.click(screen.getByTestId('segment-fasting'));
    type('health-note', '  Before breakfast  ');

    await pressSave();

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'glucose',
        systolic: null,
        diastolic: null,
        value: 93.68,
        context: 'fasting',
        note: 'Before breakfast',
      })
    );
  });

  it('saves a resting pulse reading', async () => {
    renderModal();
    fireEvent.click(screen.getByTestId('segment-resting_pulse'));
    type('health-input-value', '58');

    await pressSave();

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'resting_pulse', value: 58 })
      )
    );
  });

  it('edits a reading without changing its kind and converts mmol/l back', async () => {
    renderModal({
      mode: 'edit',
      glucoseUnit: 'mmoll',
      reading: {
        id: 'g1',
        kind: 'glucose',
        measuredAt: new Date(2026, 11, 31, 8, 15).getTime(),
        timezone: '+02:00',
        source: 'health',
        value: 94,
        context: 'fasting',
        note: 'From watch',
      },
    });

    expect(screen.queryByTestId('segment-blood_pressure')).toBeNull();
    expect((screen.getByTestId('health-input-value') as HTMLInputElement).value).toBe('5.2');

    type('health-input-value', '5.5');
    await pressSave();

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith(
      'g1',
      expect.objectContaining({
        kind: 'glucose',
        value: 99.09,
        context: 'fasting',
        note: 'From watch',
        timezone: '+02:00',
      })
    );
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('keeps the exact stored value when only the note changes in mmol/l', async () => {
    renderModal({
      mode: 'edit',
      glucoseUnit: 'mmoll',
      reading: {
        id: 'g2',
        kind: 'glucose',
        measuredAt: Date.UTC(2026, 11, 29, 22, 30),
        timezone: '+14:00',
        source: 'health',
        value: 94,
        context: 'fasting',
        note: 'From watch',
      },
    });

    expect((screen.getByTestId('health-input-value') as HTMLInputElement).value).toBe('5.2');
    type('health-note', 'Edited note');
    await pressSave();

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith(
      'g2',
      expect.objectContaining({
        value: 94,
        note: 'Edited note',
        measuredAt: Date.UTC(2026, 11, 29, 22, 30),
        timezone: '+14:00',
      })
    );
  });

  it('shows and edits the reading date and time in its stored timezone', async () => {
    renderModal({
      mode: 'edit',
      glucoseUnit: 'mgdl',
      reading: {
        id: 'g3',
        kind: 'glucose',
        measuredAt: Date.UTC(2026, 11, 30, 10, 30),
        timezone: '+14:00',
        source: 'health',
        value: 94,
        context: 'fasting',
      },
    });

    expect(screen.getByText('Date: Dec 31, 2026')).toBeTruthy();
    expect(screen.getByText('Time: 12:30 AM')).toBeTruthy();
  });
});
