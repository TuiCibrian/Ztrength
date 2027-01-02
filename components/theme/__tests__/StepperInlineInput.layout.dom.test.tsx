import { readFileSync } from 'fs';
import { join } from 'path';
import { render, screen } from '@testing-library/react';

import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useMeasuredWidth', () => ({ useMeasuredWidth: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);
const mockedMeasuredWidth = jest.mocked(useMeasuredWidth);
const Icon = (() => null) as unknown as React.ComponentType<{
  size?: number;
  color?: string;
}>;

function setRowWidth(width: number | null, fontScale = 1) {
  mockedMeasuredWidth.mockReturnValue({ width, fontScale, onLayout: jest.fn() });
}

function inlineDirections(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('div'))
    .map((node) => node.style.flexDirection)
    .filter(Boolean);
}

describe('StepperInlineInput layout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    setRowWidth(256);
  });

  it.each([
    ['Calorías estimadas', 'Puedes cambiarlas a mano'],
    ['Geschätzte Kalorien', 'Du kannst sie von Hand ändern'],
    ['Оценка калорий', 'Можно изменить вручную'],
    ['Distancia (opcional)', undefined],
    ['Distanz (optional)', undefined],
    ['Дистанция (необязательно)', undefined],
  ])('stacks the control under %s on a 360 wide phone', (label, subtitle) => {
    const { container } = render(
      <StepperInlineInput
        label={label}
        subtitle={subtitle}
        value={70}
        icon={Icon}
        onIncrement={jest.fn()}
        onDecrement={jest.fn()}
      />
    );

    expect(screen.getByText(label)).toBeTruthy();
    if (subtitle) {
      expect(screen.getByText(subtitle)).toBeTruthy();
    }
    expect(inlineDirections(container)).toContain('column');
  });

  it('keeps the control beside the text when the label fits', () => {
    setRowWidth(520);
    const { container } = render(
      <StepperInlineInput
        label="Eiweiß"
        value={70}
        onIncrement={jest.fn()}
        onDecrement={jest.fn()}
      />
    );

    expect(inlineDirections(container)).toContain('row');
    expect(inlineDirections(container)).not.toContain('column');
  });

  it('never clips the label or its explanation to one line', () => {
    const source = readFileSync(join(__dirname, '..', 'StepperInlineInput.tsx'), 'utf8');

    expect(source).not.toContain('numberOfLines');
    expect(source).not.toContain('ellipsizeMode');
  });
});
