import { render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('lucide-react-native', () => ({
  UtensilsCrossed: () => require('react').createElement('i', { 'data-icon': 'utensils' }),
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Rect: host('rect'),
  };
});

describe('MealMacroIcon', () => {
  it('renders the svg for a dominant macro', () => {
    const { container } = render(
      <MealMacroIcon macros={{ protein: 30, carbs: 10, fat: 5 }} size={48} />
    );

    expect(container.querySelector('svg[viewBox="0 0 112 112"]')).not.toBeNull();
  });

  it('renders the utensils fallback instead of the meal art when there is no macro', () => {
    const { container } = render(
      <MealMacroIcon macros={{ protein: 0, carbs: 0, fat: 0 }} size={48} />
    );

    expect(container.querySelector('svg[viewBox="0 0 112 112"]')).toBeNull();
    expect(container.querySelector('[data-icon="utensils"]')).not.toBeNull();
  });

  it('draws the carbs halo in a fixed leaf green', () => {
    const { container } = render(
      <MealMacroIcon macros={{ carbs: 60, protein: 5, fat: 2 }} size={48} />
    );

    const halo = container.querySelector('circle');
    expect(halo?.getAttribute('fill-opacity')).toBe('0.36');
    expect(halo?.getAttribute('fill')).toBe('#47ad92');
  });

  it('draws the fat avocado in fixed leaf greens', () => {
    const { container } = render(<MealMacroIcon macros={{ fat: 40 }} size={48} />);

    const fills = Array.from(container.querySelectorAll('path')).map((node) =>
      node.getAttribute('fill')
    );
    expect(fills).toContain('#2f7e78');
    expect(fills).toContain('#47ad92');
  });
});
