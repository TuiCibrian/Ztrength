import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FoodRatingCard } from '@/components/cards/FoodRatingCard';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex, THEMES } from '@/theme';
import { rateFood } from '@/utils/foodRating';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(Math.round(value)),
    formatRoundedDecimal: (value: number) => String(Number(value.toFixed(1))),
  }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (value: number) => `${Math.round(value)} kcal`,
  }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params ? `${key} ${Object.values(params).join(' ')}` : key,
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon =
    (name: string) =>
    ({ color }: { color?: string }) =>
      require('react').createElement('svg', { 'data-icon': name, 'data-color': color });

  return {
    AlertTriangle: icon('AlertTriangle'),
    Check: icon('Check'),
    Minus: icon('Minus'),
  };
});
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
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
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const useThemeMock = useTheme as jest.Mock;

const yogurt = {
  energyKcal: 61,
  proteinG: 4,
  carbsG: 4.7,
  fatG: 3.3,
  saturatedFatG: 2.1,
  sugarsG: 4.7,
  saltG: 0.1,
  fiberG: 0,
};

describe('FoodRatingCard', () => {
  beforeEach(() => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
  });

  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['retro', THEMES['kinetic-retro']],
  ])('shows the verdict, both lists and per 100 g figures on the %s skin', (_label, theme) => {
    useThemeMock.mockReturnValue(theme);
    render(<FoodRatingCard rating={rateFood({ ...yogurt, hasProteinGoal: true })} />);

    expect(screen.getByText('food.foodDetails.rating.verdict.good')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.reasons.proteinGoal')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.inFavour')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.toWatch')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.per100g')).toBeTruthy();
    expect(screen.getAllByText('food.foodDetails.rating.nutrients.protein').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('food.foodDetails.rating.figures.percentOfEnergy 26')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.levels.protein.high')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.figures.gramsPer100g 2.1')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.levels.saturatedFat.medium')).toBeTruthy();
    expect(screen.getByText('61 kcal')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.nutrients.carbs')).toBeTruthy();
    expect(screen.getByText('common.weightFormatG 4.7')).toBeTruthy();
    const tile = screen.getByTestId('food-rating-verdict-tile');
    const probe = document.createElement('div');
    probe.style.backgroundColor = addOpacityToHex(theme.colors.status.green, 0.2);
    expect(tile.style.backgroundColor).toBe(probe.style.backgroundColor);
  });

  it('uses the high colour for a high watch value and the medium colour otherwise', () => {
    const theme = THEMES['kinetic-depth'];
    useThemeMock.mockReturnValue(theme);
    render(
      <FoodRatingCard
        rating={rateFood({
          ...yogurt,
          sugarsG: 30,
          saltG: 0.6,
          saturatedFatG: 2.1,
          hasProteinGoal: false,
        })}
      />
    );

    expect(screen.getByText('food.foodDetails.rating.verdict.watch')).toBeTruthy();
    expect(screen.getByText('food.foodDetails.rating.reasons.highInSugars')).toBeTruthy();
    const high = screen.getByText('food.foodDetails.rating.levels.sugars.high');
    const medium = screen.getByText('food.foodDetails.rating.levels.salt.medium');
    const probe = document.createElement('div');
    probe.style.color = theme.colors.status.error;
    expect(high.style.color).toBe(probe.style.color);
    probe.style.color = theme.colors.status.amber;
    expect(medium.style.color).toBe(probe.style.color);
    const tileProbe = document.createElement('div');
    tileProbe.style.backgroundColor = addOpacityToHex(theme.colors.status.error, 0.2);
    expect(screen.getByTestId('food-rating-verdict-tile').style.backgroundColor).toBe(
      tileProbe.style.backgroundColor
    );
  });

  it('names the missing data, shows what is available and gives no verdict', () => {
    render(
      <FoodRatingCard
        rating={rateFood({
          energyKcal: 100,
          proteinG: 5,
          fatG: 0,
          saturatedFatG: 1,
          sugarsG: undefined,
          saltG: 0.2,
          fiberG: 4,
        })}
      />
    );

    expect(
      screen.getByText('food.foodDetails.rating.missing food.foodDetails.rating.nutrients.sugars')
    ).toBeTruthy();
    expect(screen.queryByText('food.foodDetails.rating.verdict.good')).toBeNull();
    expect(screen.queryByText('food.foodDetails.rating.verdict.moderation')).toBeNull();
    expect(screen.queryByText('food.foodDetails.rating.verdict.watch')).toBeNull();
    expect(screen.getByText('food.foodDetails.rating.inFavour')).toBeTruthy();
    expect(screen.getAllByText('food.foodDetails.rating.nutrients.protein').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('food.foodDetails.rating.per100g')).toBeTruthy();
    expect(screen.getByText('food.notAvailable')).toBeTruthy();
  });

  it('renders nothing for a food counted per serving without a weight', () => {
    const { container } = render(
      <FoodRatingCard rating={rateFood({ ...yogurt, basis: 'per_serving' })} />
    );

    expect(container.textContent).toBe('');
  });
});
