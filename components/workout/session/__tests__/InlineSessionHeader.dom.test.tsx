import { fireEvent, render, screen } from '@testing-library/react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

import { InlineSessionHeader } from '../InlineSessionHeader';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({ AlarmClock: () => null, ChevronDown: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useDurationLabel', () => ({
  useDurationLabel: () => (seconds: number) => `${seconds}s`,
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ accessibilityLabel, onPress }: { accessibilityLabel: string; onPress: () => void }) =>
    require('react').createElement('button', {
      'aria-label': accessibilityLabel,
      onClick: onPress,
    }),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) =>
    require('react').createElement('button', {
      'aria-label': accessibilityLabel,
      onClick: onPress,
    }),
}));

function renderHeader(showTimer: boolean, paused = false) {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-silver']);
  const handlers = {
    onDurationPress: jest.fn(),
    onPause: jest.fn(),
    onTimer: jest.fn(),
    onFinish: jest.fn(),
  };
  render(
    <InlineSessionHeader
      title="Day 1"
      elapsedSeconds={720}
      volumeKg={1520}
      workingSets={1}
      units="metric"
      timerOpen={false}
      showTimer={showTimer}
      busy={false}
      paused={paused}
      {...handlers}
    />
  );
  return handlers;
}

describe('InlineSessionHeader', () => {
  it('shows the session totals and reports each action', () => {
    const { onDurationPress, onPause, onTimer, onFinish } = renderHeader(true);
    expect(screen.getByTestId('session-stat-duration').textContent).toBe('720s');
    expect(screen.getByTestId('session-stat-volume').textContent).toContain('1,520');
    expect(screen.getByTestId('session-stat-sets').textContent).toBe('1');

    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.pauseTimer' }));
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.leaveWorkout' }));
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.restReady' }));
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.finish' }));
    expect([onDurationPress, onPause, onTimer, onFinish].map((fn) => fn.mock.calls.length)).toEqual(
      [1, 1, 1, 1]
    );
  });

  it('marks the duration as paused when the workout is paused', () => {
    renderHeader(true, true);
    expect(screen.getByTestId('session-stat-duration').textContent).toBe('720s');
    expect(screen.queryByText('trainingFlow.stats.duration')).toBeNull();
    expect(screen.getByText('trainingFlow.paused')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'trainingFlow.paused' })).toBeTruthy();
  });

  it('hides the clock while there is nothing to rest from', () => {
    renderHeader(false);
    expect(screen.queryByRole('button', { name: 'trainingFlow.restReady' })).toBeNull();
  });
});
