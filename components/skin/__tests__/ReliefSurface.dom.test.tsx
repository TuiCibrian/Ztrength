import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ReliefLayer, ReliefPressable, ReliefWell } from '@/components/skin/ReliefSurface';
import { Button } from '@/components/theme/Button';
import { Chip } from '@/components/theme/Chip';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { Switch } from '@/components/theme/Switch';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ colors, children }: { colors: string[]; children?: ReactNode }) =>
    require('react').createElement('i', { 'data-stops': colors.join() }, children),
}));

const mockedTheme = jest.mocked(useTheme);

describe.each(['kinetic-silver', 'kinetic-silver-light'] as const)('relief on %s', (id) => {
  const theme = THEMES[id];
  const relief = theme.skin.relief!;
  const faceOf = (element: HTMLElement) =>
    element.querySelector('[data-stops]')?.getAttribute('data-stops');

  beforeEach(() => mockedTheme.mockReturnValue(theme));

  it('draws the main action as polished metal and any other button as a raised key', () => {
    render(
      <>
        <Button label="Start" />
        <Button label="Preview" variant="secondary" />
        <Button label="Delete" variant="discard" />
      </>
    );

    expect(faceOf(screen.getByText('Start').parentElement!)).toBe(
      relief.faces.primary.stops.join()
    );
    expect(faceOf(screen.getByText('Preview').parentElement!)).toBe(
      relief.faces.raised.stops.join()
    );
    expect(faceOf(screen.getByText('Delete').parentElement!)).toBe(
      relief.faces.danger.stops.join()
    );
  });

  it('does not press a disabled button', () => {
    const onPress = jest.fn();
    render(<Button label="Start" disabled onPress={onPress} />);
    fireEvent.click(screen.getByText('Start'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('sinks a selected chip and keeps its radio semantics', () => {
    render(
      <>
        <Chip label="2" selected testID="on" />
        <Chip label="3" testID="off" />
      </>
    );

    expect(faceOf(screen.getByTestId('on'))).toBeUndefined();
    expect(faceOf(screen.getByTestId('off'))).toBe(relief.faces.raised.stops.join());
    expect(screen.getByTestId('on').getAttribute('aria-checked')).toBe('true');
  });

  it('sinks only the chosen segment', () => {
    const onValueChange = jest.fn();
    render(
      <SegmentedControl
        options={[
          { label: 'Inline', value: 'a' },
          { label: 'Guided', value: 'b' },
        ]}
        value="a"
        onValueChange={onValueChange}
      />
    );

    expect(faceOf(screen.getByRole('radio', { name: 'Inline' }))).toContain(relief.well.shade);
    expect(faceOf(screen.getByRole('radio', { name: 'Guided' }))).toBeUndefined();
    fireEvent.click(screen.getByRole('radio', { name: 'Guided' }));
    expect(onValueChange).toHaveBeenCalledWith('b');
  });

  it('keeps the switch a switch', () => {
    const onValueChange = jest.fn();
    render(<Switch value={false} onValueChange={onValueChange} accessibilityLabel="Notes" />);
    fireEvent.click(screen.getByRole('switch', { name: 'Notes' }));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('keeps the height while pressed, so nothing around a button moves', () => {
    render(<ReliefPressable surface="raised" testID="key" style={{ paddingVertical: 8 }} />);
    const { paddingTop, paddingBottom } = screen.getByTestId('key').style;
    expect(parseFloat(paddingTop) + parseFloat(paddingBottom)).toBe(16 + relief.edge.regular);
  });
});

it('draws no relief on a skin without one', () => {
  mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  const { container } = render(
    <>
      <ReliefLayer surface="primary" radius={8} />
      <ReliefWell radius={8} />
    </>
  );
  expect(container.innerHTML).toBe('');
});
