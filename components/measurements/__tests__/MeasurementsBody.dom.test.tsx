import { act, fireEvent, render, screen } from '@testing-library/react';

import { MeasurementsBody } from '@/components/measurements/MeasurementsBody';

const mockDays: Record<string, unknown[]> = {};
const mockValues = new Map<string, number>();

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useProgressPhotos', () => ({
  useProgressPhotos: () => ({ photos: [], isLoading: false }),
}));
jest.mock('@/hooks/useMeasurementHistory', () => ({
  useMeasurementDays: (type: string) => mockDays[type] ?? [],
  useMeasurementValues: () => mockValues,
}));
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/components/charts/LineChart', () => ({ LineChart: () => null }));
jest.mock('@/components/theme/Chip', () => ({
  Chip: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({ IconButton: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/measurements/EntryMenu', () => ({
  EntryMenu: () => <div>entry menu</div>,
}));
jest.mock('@/components/measurements/PhotoViewer', () => ({ PhotoViewer: () => null }));
jest.mock('@/components/modals/ProgressPhotosModal', () => ({ ProgressPhotosModal: () => null }));

const entry = (id: string, day: number) => ({
  dayKey: Date.UTC(2026, 4, day),
  record: { id },
  ids: [id],
  updatedAt: 1,
});

beforeEach(() => {
  mockDays.weight = [];
  mockDays.waist = [];
  mockValues.clear();
});

describe('MeasurementsBody', () => {
  it('shows the history of the measure picked in the pills', async () => {
    mockDays.weight = [entry('w1', 3)];
    mockDays.waist = [entry('c1', 2)];
    mockValues.set('w1', 75).set('c1', 81);
    render(<MeasurementsBody onAdd={jest.fn()} onEdit={jest.fn()} />);

    expect(screen.getByTestId('measurement-row-w1')).toBeTruthy();
    expect(screen.queryByTestId('measurement-row-c1')).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText('measurements.names.waist'));
    });

    expect(screen.getByTestId('measurement-row-c1')).toBeTruthy();
    expect(screen.getByLabelText(/81 cm$/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('measurement-row-c1'));
    expect(screen.getByText('entry menu')).toBeTruthy();
  });

  it('pages the history thirty days at a time', () => {
    mockDays.weight = Array.from({ length: 45 }, (_, index) => entry(`w${index}`, 1));
    render(<MeasurementsBody onAdd={jest.fn()} onEdit={jest.fn()} />);

    expect(screen.getAllByTestId(/^measurement-row-/)).toHaveLength(30);
    fireEvent.click(screen.getByText('common.loadMore'));
    expect(screen.getAllByTestId(/^measurement-row-/)).toHaveLength(45);
  });

  it('offers to add when there is nothing yet', () => {
    const onAdd = jest.fn();
    render(<MeasurementsBody onAdd={onAdd} onEdit={jest.fn()} />);

    expect(screen.getByTestId('measurements-empty')).toBeTruthy();
    fireEvent.click(screen.getByText('measurements.add'));
    expect(onAdd).toHaveBeenCalled();
  });
});
