import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { rateFood } from '@/utils/foodRating';

import { FoodNutritionSectionCard } from '../FoodNutritionSectionCard';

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
    formatEnergy: (value: number) => String(Math.round(value)),
    toDisplay: (value: number) => value,
    unitLabel: 'kcal',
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
    AlertCircle: icon('AlertCircle'),
    AlertTriangle: icon('AlertTriangle'),
    Check: icon('Check'),
    Edit3: icon('Edit3'),
    Layers: icon('Layers'),
    Minus: icon('Minus'),
    Tag: icon('Tag'),
  };
});
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) =>
    require('react').createElement('div', null, children),
}));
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
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: () => <div>food-info-card</div>,
}));
jest.mock('@/components/cards/AdditionalNutritionCard', () => ({
  AdditionalNutritionCard: () => <div>additional-nutrition</div>,
}));
jest.mock('@/components/cards/InfoCard', () => ({
  InfoCard: () => <div>info-card</div>,
}));
jest.mock('@/components/cards/IngredientListModal', () => ({
  IngredientListModal: () => null,
}));

const useThemeMock = useTheme as jest.Mock;

const baseProps = {
  food: {
    name: 'Yogurt',
    category: '',
    calories: 61,
    protein: 4,
    carbs: 4.7,
    fat: 3.3,
  },
  canEdit: false,
  mode: 'food' as const,
  nutritionalData: {
    fiber: 0,
    sugar: 4.7,
    saturatedFat: 2.1,
    sodium: 0.04,
  },
  servingSize: 100,
  isLoadingDetails: false,
  useQualityAccordion: false,
  nutritionQuality: { nutriScore: 'a' },
};

const completeRating = rateFood({
  energyKcal: 61,
  proteinG: 4,
  carbsG: 4.7,
  fatG: 3.3,
  saturatedFatG: 2.1,
  sugarsG: 4.7,
  saltG: 0.1,
  fiberG: 0,
  hasProteinGoal: true,
});

describe('FoodNutritionSectionCard rating', () => {
  beforeEach(() => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('shows the food rating while keeping the Nutri-Score badge', () => {
    render(<FoodNutritionSectionCard {...baseProps} foodRating={completeRating} />);

    expect(screen.getByText('food.foodDetails.rating.verdict.good')).toBeTruthy();
    expect(screen.getByText('food.logDetails.nutriScore')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
  });

  it('keeps the Nutri-Score badge on a per-serving food without a rating', () => {
    render(
      <FoodNutritionSectionCard
        {...baseProps}
        foodRating={rateFood({
          energyKcal: 61,
          proteinG: 4,
          carbsG: 4.7,
          fatG: 3.3,
          saturatedFatG: 2.1,
          sugarsG: 4.7,
          saltG: 0.1,
          basis: 'per_serving',
        })}
      />
    );

    expect(screen.queryByText('food.foodDetails.rating.verdict.good')).toBeNull();
    expect(screen.queryByText('food.foodDetails.rating.per100g')).toBeNull();
    expect(screen.getByText('food.logDetails.nutriScore')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
  });
});
