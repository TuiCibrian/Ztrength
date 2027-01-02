import { fireEvent, render } from '@testing-library/react';

import { CheckBoxIndicator, CheckRadioBox } from '@/components/theme/CheckRadioBox';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => ({
  Check: ({ color }: { color: string }) =>
    require('react').createElement('span', { 'data-testid': 'check-icon', 'data-color': color }),
}));
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);

describe('CheckRadioBox on the flat skin', () => {
  it('draws no plate and toggles on press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onValueChange = jest.fn();
    const { container, getByText } = render(
      <CheckRadioBox label="Metric" value={false} onValueChange={onValueChange} />
    );

    expect(container.querySelector('svg')).toBeNull();
    fireEvent.click(getByText('Metric'));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

const normalizeColor = (color: string) => {
  const element = document.createElement('div');
  element.style.color = color;
  return element.style.color;
};

describe('CheckBoxIndicator success tone', () => {
  it('fills a ticked box green with ink that contrasts, and leaves it plain while unchecked', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const theme = THEMES['kinetic-depth'];
    const { getByTestId, queryByTestId, rerender } = render(
      <CheckBoxIndicator checked checkedTone="success" />
    );

    expect(getByTestId('checkbox-indicator-success').style.backgroundColor).toBe(
      normalizeColor(theme.colors.status.green)
    );
    expect(getByTestId('check-icon').getAttribute('data-color')).toBe(theme.colors.text.onAccent);

    rerender(<CheckBoxIndicator checked={false} checkedTone="success" />);
    expect(queryByTestId('checkbox-indicator-success')).toBeNull();
    expect(queryByTestId('check-icon')).toBeNull();
  });
});

describe('CheckRadioBox on the memphis skin', () => {
  it('plates the box and keeps label and toggle', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onValueChange = jest.fn();
    const { container, getByText } = render(
      <CheckRadioBox label="Metric" value={true} onValueChange={onValueChange} type="radio" />
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    fireEvent.click(getByText('Metric'));
    expect(onValueChange).toHaveBeenCalledWith(false);
  });
});
