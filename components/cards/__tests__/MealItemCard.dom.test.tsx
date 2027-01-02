import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealItemCard } from '@/components/cards/MealItemCard';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ toDisplay: (value: number) => value, unitLabel: 'kcal' }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false }),
}));
jest.mock('@/hooks/useImageFailed', () => ({
  useImageFailed: () => ({ failed: false, onError: jest.fn() }),
}));
jest.mock('@/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: 400, fontScale: 1, onLayout: jest.fn() }),
}));
jest.mock('@/components/nutrition/MealMacroIcon', () => ({
  MealMacroIcon: () => <div data-testid="meal-macro-icon" />,
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${Object.values(params).join(' ')}` : key,
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (_target, key) => (key === '__esModule' ? true : icon) }
  );
});
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const flat = resolveTheme('kinetic-scope', { isPlated: false });
const plated = resolveTheme('kinetic-scope', { isPlated: true });

const props = {
  title: 'Curry',
  tags: ['Lunch'],
  calories: 500,
  macros: { protein: '30 g', carbs: '35 g', fat: '15 g' },
  macroGrams: { protein: 30, carbs: 35, fat: 15 },
  imageUrl: 'file:///curry.jpg',
};

describe.each([
  ['flat', flat],
  ['plated', plated],
])('MealItemCard on the %s skin', (_name, theme) => {
  it('opens the recipe from the heading while the actions are siblings', () => {
    mockedTheme.mockReturnValue(theme);
    const onPress = jest.fn();
    const onToggleFavorite = jest.fn();
    const onMenuPress = jest.fn();
    render(
      <MealItemCard
        {...props}
        isFavorite={false}
        onPress={onPress}
        onToggleFavorite={onToggleFavorite}
        onMenuPress={onMenuPress}
      />
    );

    const heading = screen.getByRole('button', { name: 'Curry' });
    expect(within(heading).queryByRole('button', { name: /moreOptions/i })).toBeNull();

    fireEvent.click(heading);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onToggleFavorite).not.toHaveBeenCalled();
    expect(onMenuPress).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /addToFavorites/ }));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'common.a11y.moreOptions' }));
    expect(onMenuPress).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
