import { act, fireEvent, render, screen } from '@testing-library/react';

import { AddMeasurementModal } from '@/components/modals/AddMeasurementModal';

const mockCreateMetrics = jest.fn(async (_rows: unknown[]) => []);
const mockUpdateMetric = jest.fn(async (..._args: unknown[]) => undefined);
const mockHistory = jest.fn(async (_type: string, _range: unknown) => [] as unknown[]);
const mockAddPhoto = jest.fn(async (_photo: unknown) => undefined);

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => false, pending: false }),
}));
jest.mock('@/hooks/useProgressPhotos', () => ({
  useProgressPhotos: () => ({ photos: [], isLoading: false }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: {
    createMetrics: (rows: unknown[]) => mockCreateMetrics(rows),
    updateMetric: (...args: unknown[]) => mockUpdateMetric(...args),
    getMetricsHistory: (type: string, range: unknown) => mockHistory(type, range),
    getLatest: async () => null,
  },
}));
jest.mock('@/database/services/ProgressPhotoService', () => ({
  ProgressPhotoService: { add: (photo: unknown) => mockAddPhoto(photo), remove: jest.fn() },
}));
jest.mock('@/utils/personalPhotoFiles', () => ({
  savePersonalPhoto: async () => 'stored.jpg',
  deletePersonalPhoto: jest.fn(),
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/components/measurements/PhotoBox', () => ({
  PhotoBox: ({ onPick }: { onPick: (uri: string) => void }) => (
    <button onClick={() => onPick('file:///picked.jpg')}>pick photo</button>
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
    testID: string;
  }) => (
    <input
      data-testid={testID}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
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
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/ListRow', () => ({ ListRow: () => null }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    headerRight,
    children,
  }: {
    headerRight: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <div>
      {headerRight}
      {children}
    </div>
  ),
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const onClose = jest.fn();

async function renderModal(mode: 'add' | 'edit' = 'add') {
  await act(async () => {
    render(<AddMeasurementModal visible onClose={onClose} target={{ mode, day: new Date() }} />);
  });
}

const type = (field: string, text: string) =>
  fireEvent.change(screen.getByTestId(`measurement-field-${field}`), { target: { value: text } });

const save = () => screen.getByTestId('measurement-save') as HTMLButtonElement;

async function pressSave() {
  await act(async () => {
    fireEvent.click(save());
  });
}

const dayRecord = (id: string, value: number, unit: string) => ({
  id,
  getDecrypted: async () => ({ value, unit }),
});

beforeEach(() => {
  jest.clearAllMocks();
  mockHistory.mockResolvedValue([]);
});

describe('AddMeasurementModal', () => {
  it('saves only the touched fields', async () => {
    await renderModal();
    expect(save().disabled).toBe(true);

    type('waist', '81,5');
    await pressSave();

    expect(mockCreateMetrics).toHaveBeenCalledWith([
      expect.objectContaining({ type: 'waist', value: 81.5, unit: 'cm' }),
    ]);
    expect(mockUpdateMetric).not.toHaveBeenCalled();
    expect(mockAddPhoto).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('updates the value the day already has instead of adding another', async () => {
    mockHistory.mockImplementation(async (metric: string) =>
      metric === 'weight' ? [dayRecord('w1', 75, 'kg')] : []
    );
    await renderModal('edit');
    expect((screen.getByTestId('measurement-field-weight') as HTMLInputElement).value).toBe('75');
    expect(save().disabled).toBe(true);

    type('weight', '74');
    await pressSave();

    expect(mockUpdateMetric).toHaveBeenCalledWith('w1', { value: 74, unit: 'kg' });
    expect(mockCreateMetrics).toHaveBeenCalledWith([]);
  });

  it('stays open and saves nothing while a value is out of range', async () => {
    await renderModal();

    type('body_fat', '90');
    await pressSave();

    expect(mockCreateMetrics).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('common.bodyRange')).toBeTruthy();
  });

  it('saves a photo on its own', async () => {
    await renderModal();

    fireEvent.click(screen.getByText('pick photo'));
    await pressSave();

    expect(mockAddPhoto).toHaveBeenCalledWith(expect.objectContaining({ photo: 'stored.jpg' }));
    expect(mockCreateMetrics).toHaveBeenCalledWith([]);
  });
});
