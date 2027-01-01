import { fireEvent, render, screen } from '@testing-library/react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

import { SessionTopBar } from '../SessionTopBar';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) => {
      if (key === 'trainingFlow.pausedDuration') {
        return `${key}:${options?.duration}`;
      }

      if (key === 'trainingFlow.progress') {
        return `${key}:${options?.done}/${options?.total}`;
      }

      return key;
    },
  }),
  Trans: ({ values }: { values: { first: string; second: string } }) =>
    require('react').createElement('span', null, `${values.first} · ${values.second}`),
}));
jest.mock('lucide-react-native', () => ({
  LayoutList: () => null,
  MoreVertical: () => null,
  Square: () => null,
}));
jest.mock('@/components/theme/BackButton', () => ({
  BackButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => <button onClick={onPress}>{accessibilityLabel}</button>,
}));
jest.mock('@/components/theme/IconButton', () => ({ IconButton: () => null }));
jest.mock('@/components/theme/ProgressBar', () => ({ ProgressBar: () => null }));
jest.mock('@/components/theme/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => undefined }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

function renderBar(paused: boolean) {
  jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-silver']);
  const handlers = {
    onViewChange: jest.fn(),
    onDurationPress: jest.fn(),
    onPause: jest.fn(),
    onMore: jest.fn(),
  };
  render(
    <SessionTopBar
      title="Day 1"
      duration="00:12:34"
      done={1}
      total={9}
      view="guided"
      paused={paused}
      {...handlers}
    />
  );
  return handlers;
}

describe('SessionTopBar', () => {
  it('shows the duration and opens the pause sheet when it is pressed', () => {
    const { onDurationPress, onPause } = renderBar(false);

    expect(screen.getByText('00:12:34 · trainingFlow.progress:1/9')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'trainingFlow.leaveWorkout' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.pauseTimer' }));
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.leaveWorkout' }));
    expect(onDurationPress).toHaveBeenCalledTimes(1);
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('shows that the workout is paused in place of the running clock', () => {
    const { onDurationPress } = renderBar(true);

    expect(
      screen.getByText('trainingFlow.pausedDuration:00:12:34 · trainingFlow.progress:1/9')
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.paused' }));
    expect(onDurationPress).toHaveBeenCalledTimes(1);
  });
});
