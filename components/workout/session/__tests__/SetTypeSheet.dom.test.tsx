import { fireEvent, render, screen } from '@testing-library/react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

import { SetTypeSheet } from '../SetTypeSheet';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));
jest.mock('lucide-react-native', () => {
  const icon = ({ color }: { color?: string }) =>
    require('react').createElement('svg', { 'data-icon': 'true', 'data-color': color });

  return new Proxy(
    { __esModule: true },
    { get: (target, name) => (name in target ? target[name as keyof typeof target] : icon) }
  );
});
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    onClose,
    children,
  }: {
    title: string;
    onClose: () => void;
    children?: React.ReactNode;
  }) => (
    <div>
      <span>{title}</span>
      <button onClick={onClose}>sheet-close</button>
      {children}
    </div>
  ),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);

function renderSheet(overrides: Partial<React.ComponentProps<typeof SetTypeSheet>> = {}) {
  const order: string[] = [];
  const props: React.ComponentProps<typeof SetTypeSheet> = {
    title: 'Set 3',
    normalMark: '3',
    current: 'normal',
    onSelect: jest.fn(() => order.push('select')),
    onDetails: jest.fn(() => order.push('details')),
    onRemove: jest.fn(() => order.push('remove')),
    onClose: jest.fn(() => order.push('close')),
    ...overrides,
  };
  render(<SetTypeSheet {...props} />);
  return { props, order };
}

describe('SetTypeSheet', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('lists the four types with their explanations, effort and note, and remove', () => {
    renderSheet({ current: 'drop_set' });

    expect(screen.getByText('Set 3')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.normal')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.normalHint')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.warmup')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.drop_set')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.dropSetHint')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.failure')).toBeTruthy();
    expect(screen.getByText('trainingFlow.setTypes.failureHint')).toBeTruthy();
    expect(screen.getByText('trainingFlow.effortAndNote')).toBeTruthy();
    expect(screen.getByText('trainingFlow.removeSet')).toBeTruthy();
    expect(screen.getByTestId('set-type-drop_set').querySelectorAll('[data-icon]')).toHaveLength(1);
    expect(screen.getByTestId('set-type-normal').querySelectorAll('[data-icon]')).toHaveLength(0);
  });

  it('leads every row with its mark: the set number for normal and the translated letter', () => {
    renderSheet({ current: 'normal' });

    expect(screen.getByTestId('set-type-mark-normal').textContent).toBe('3');
    expect(screen.getByTestId('set-type-mark-warmup').textContent).toBe('trainingFlow.warmupShort');
    expect(screen.getByTestId('set-type-mark-drop_set').textContent).toBe(
      'trainingFlow.dropSetShort'
    );
    expect(screen.getByTestId('set-type-mark-failure').textContent).toBe(
      'trainingFlow.failureShort'
    );
  });

  it('closes and selects the pressed type', () => {
    const { props, order } = renderSheet();

    fireEvent.click(screen.getByTestId('set-type-failure'));

    expect(props.onSelect).toHaveBeenCalledWith('failure');
    expect(order).toEqual(['close', 'select']);
  });

  it('opens effort and note and gives removal as its own action', () => {
    const { props, order } = renderSheet();

    fireEvent.click(screen.getByTestId('set-type-details'));
    expect(props.onDetails).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['close', 'details']);

    fireEvent.click(screen.getByTestId('set-type-remove'));
    expect(props.onRemove).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['close', 'details', 'close', 'remove']);
  });

  it('hides effort and note and remove when the caller does not offer them', () => {
    renderSheet({ onDetails: undefined, onRemove: undefined });

    expect(screen.queryByTestId('set-type-details')).toBeNull();
    expect(screen.queryByTestId('set-type-remove')).toBeNull();
  });
});
