import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { WaterContainerEditor } from '@/components/water/WaterContainerEditor';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockBack = jest.fn();
const mockGetById = jest.fn();
const mockReset = jest.fn();
const mockUpdate = jest.fn(async () => ({}));
const mockShowSnackbar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
const mockedTheme = jest.mocked(useTheme);

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

jest.mock('lucide-react-native', () => ({
  Minus: () => null,
  Plus: () => null,
  WifiOff: () => null,
}));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: unknown } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children?: unknown }) =>
    require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: unknown }) =>
    require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: unknown }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: { title: string }) => require('react').createElement('h1', null, title),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress?: () => void }) =>
    require('react').createElement('button', { type: 'button', onClick: onPress }, label),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
  }) =>
    require('react').createElement(
      'button',
      { type: 'button', onClick: onPress, 'aria-label': accessibilityLabel },
      accessibilityLabel
    ),
}));
jest.mock('@/components/theme/ErrorStateCard', () => ({
  ErrorStateCard: ({ title }: { title: string }) =>
    require('react').createElement('div', null, title),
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
  }) =>
    require('react').createElement('input', {
      value,
      'data-testid': testID,
      onChange: (event: { target: { value: string } }) => onChangeText(event.target.value),
    }),
}));
jest.mock('@/components/theme/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) =>
    require('react').createElement('input', {
      value,
      onChange: (event: { target: { value: string } }) => onChangeText(event.target.value),
    }),
}));

jest.mock('@/database/services/WaterContainerService', () => ({
  WaterContainerService: {
    getById: (...args: unknown[]) => mockGetById(...args),
    reset: (...args: unknown[]) => mockReset(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
  },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({
  showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args),
}));

const flask = {
  id: 'builtin-flask',
  builtinKey: 'flask',
  name: null,
  drawing: 'flask',
  amountMl: 750,
  order: 2,
};

describe('WaterContainerEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedTheme.mockReturnValue(THEMES['kinetic-silver']);
    mockGetById.mockResolvedValue(flask);
    mockUpdate.mockResolvedValue({});
  });

  it('saves the chosen amount, drawing and name', async () => {
    render(<WaterContainerEditor containerId="builtin-flask" />);

    await screen.findByText('nutrition.water.containerNames.flask');
    fireEvent.click(screen.getByTestId('water-preset-1000'));
    fireEvent.click(screen.getByTestId('water-drawing-bottle'));
    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith('builtin-flask', {
      amountMl: 1000,
      drawing: 'bottle',
      name: null,
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('resets a built-in to its original defaults and saves them', async () => {
    mockGetById.mockResolvedValue({
      ...flask,
      name: 'Big flask',
      drawing: 'bottle',
      amountMl: 900,
    });
    mockReset.mockResolvedValue(flask);

    render(<WaterContainerEditor containerId="builtin-flask" />);

    await screen.findByText('Big flask');
    fireEvent.click(screen.getByText('nutrition.water.containerEditor.reset'));
    await waitFor(() => expect(mockReset).toHaveBeenCalledWith('builtin-flask'));

    fireEvent.click(screen.getByText('common.save'));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith('builtin-flask', {
      amountMl: 750,
      drawing: 'flask',
      name: null,
    });
  });
});
