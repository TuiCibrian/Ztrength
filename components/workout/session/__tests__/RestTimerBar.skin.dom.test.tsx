import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RestTimerBar } from '@/components/workout/session/RestTimerBar';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({ fontStyle: 'italic' }) }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ restTimerHaptics: false, restHeadsUpSeconds: 10 }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number, options?: { minimumIntegerDigits?: number }) =>
      String(value).padStart(options?.minimumIntegerDigits ?? 1, '0'),
  }),
}));
jest.mock('@/components/workout/session/RestGame', () => ({
  RestGame: () => null,
  useRestGameAvailable: () => false,
}));
jest.mock('@/components/theme/Chip', () => ({ Chip: () => null }));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ accessibilityLabel, onPress }: { accessibilityLabel: string; onPress: () => void }) =>
    require('react').createElement('button', {
      'aria-label': accessibilityLabel,
      onClick: onPress,
    }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({
  Timer: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return { __esModule: true, default: host('svg'), Path: host('path') };
});

describe('RestTimerBar skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('keeps the timer action on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const onToggleExpanded = jest.fn();
    const { container, getByRole, getByText } = render(
      <RestTimerBar
        remaining={30}
        restId={1}
        total={60}
        defaultRest={60}
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onAdjust={jest.fn()}
      />
    );
    fireEvent.click(getByRole('button', { name: 'trainingFlow.rest 0:30' }));
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);
    expect(getByText('0:30')).toBeTruthy();
    if (name === 'kinetic-retro') {
      expect((getByText('0:30') as HTMLElement).style.fontStyle).toBe('italic');
      expect(
        Array.from(container.querySelectorAll<HTMLElement>('div')).some(
          (node) => getComputedStyle(node).borderTopWidth === `${theme.skin.outline.regular}px`
        )
      ).toBe(true);
    } else {
      expect(container.querySelector('svg')).toBeNull();
      expect((getByText('0:30') as HTMLElement).style.fontStyle).toBe('');
    }
  });

  it.each([
    [0, '200px'],
    [30, '160px'],
  ])('keeps room for whole words with %d seconds left, so the buttons wrap', (remaining, basis) => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-depth']);
    const { getByRole } = render(
      <RestTimerBar
        remaining={remaining}
        restId={1}
        total={60}
        defaultRest={60}
        expanded={false}
        onToggleExpanded={jest.fn()}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onAdjust={jest.fn()}
        onOpenWorkTimer={jest.fn()}
      />
    );

    expect(getComputedStyle(getByRole('button')).flexBasis).toBe(basis);
  });

  it('shows one row with both steps and skip while a condensed rest runs', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-silver']);
    const onAdjust = jest.fn();
    const onStop = jest.fn();
    const { getByRole } = render(
      <RestTimerBar
        condensed
        remaining={72}
        restId={1}
        total={90}
        defaultRest={90}
        expanded={false}
        onToggleExpanded={jest.fn()}
        onStart={jest.fn()}
        onStop={onStop}
        onAdjust={onAdjust}
      />
    );

    fireEvent.click(getByRole('button', { name: 'trainingFlow.minus15' }));
    fireEvent.click(getByRole('button', { name: 'trainingFlow.plus15' }));
    fireEvent.click(getByRole('button', { name: 'trainingFlow.skipRest' }));
    expect(onAdjust.mock.calls).toEqual([[-15], [15]]);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(getByRole('button', { name: 'trainingFlow.rest 1:12' })).toBeTruthy();
  });

  it('draws nothing while hidden', () => {
    jest.mocked(useTheme).mockReturnValue(THEMES['kinetic-silver']);
    const { container } = render(
      <RestTimerBar
        visible={false}
        remaining={0}
        restId={1}
        total={0}
        defaultRest={90}
        expanded={false}
        onToggleExpanded={jest.fn()}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onAdjust={jest.fn()}
      />
    );
    expect(container.innerHTML).toBe('');
  });
});
