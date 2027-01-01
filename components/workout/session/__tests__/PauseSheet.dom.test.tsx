import { fireEvent, render, screen } from '@testing-library/react';

import { PauseSheet } from '../PauseSheet';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { duration?: string }) =>
      options?.duration ? `${key}:${options.duration}` : key,
  }),
}));
jest.mock('lucide-react-native', () => ({
  Play: () => <span data-testid="pause-play-icon" />,
}));
jest.mock('@/hooks/useClock', () => ({ useClock: () => 5_000_000 }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useDurationLabel', () => ({
  useDurationLabel: () => (seconds: number) => `${seconds}s`,
}));
jest.mock('../RestTimerBar', () => ({
  useClockFormat: () => (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    subtitle,
    onClose,
    children,
  }: {
    title: string;
    subtitle?: string;
    onClose?: () => void;
    children?: React.ReactNode;
  }) => (
    <div>
      <span>{title}</span>
      <span>{subtitle}</span>
      <button onClick={onClose}>sheet-close</button>
      {children}
    </div>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    icon: Icon,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    icon?: React.ComponentType;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {Icon ? <Icon /> : null}
      {label}
    </button>
  ),
}));

const NOW = 5_000_000;

function renderSheet(props: Partial<React.ComponentProps<typeof PauseSheet>> = {}) {
  const onContinue = props.onContinue ?? jest.fn();
  const onClose = props.onClose ?? jest.fn();
  render(
    <PauseSheet
      visible
      stoppedSeconds={1450}
      pausedAt={NOW - 180_000}
      busy={false}
      onContinue={onContinue}
      onClose={onClose}
      {...props}
    />
  );
  return { onContinue, onClose };
}

describe('PauseSheet', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => jest.restoreAllMocks());

  it('shows the stopped time, how long it has been paused, and Continue', () => {
    const { onContinue } = renderSheet();

    expect(screen.getByText('trainingFlow.pauseSheet.title')).toBeTruthy();
    expect(screen.getByText('trainingFlow.pauseSheet.body')).toBeTruthy();
    expect(screen.getByTestId('pause-sheet-elapsed').textContent).toBe('24:10');
    expect(screen.getByTestId('pause-sheet-paused-for').textContent).toBe(
      'trainingFlow.pauseSheet.pausedFor:180s'
    );
    expect(screen.getByTestId('pause-play-icon')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.pauseSheet.continue' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('closes without resuming when dismissed', () => {
    const { onClose, onContinue } = renderSheet();

    fireEvent.click(screen.getByRole('button', { name: 'sheet-close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
  });
});
