import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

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
    formatRoundedDecimal: (value: number, decimals: number) =>
      String(Number(value.toFixed(decimals))),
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
    t: (key: string) => key,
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
    Edit3: icon('Edit3'),
  };
});
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: () => <div>food-info-card</div>,
}));
jest.mock('@/components/cards/InfoCard', () => ({
  InfoCard: () => <div>info-card</div>,
}));
jest.mock('@/components/cards/IngredientListModal', () => ({
  IngredientListModal: () => null,
}));
jest.mock('@/components/cards/AdditionalNutritionCard', () => ({
  AdditionalNutritionCard: ({
    rows,
  }: {
    rows?: { key: string; label: string; value: string }[];
  }) => (
    <div>
      {rows?.map((row) => (
        <span key={row.key}>{`${row.label}:${row.value}`}</span>
      ))}
    </div>
  ),
}));

const useThemeMock = useTheme as jest.Mock;

describe('FoodNutritionSectionCard salt', () => {
  beforeEach(() => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('shows salt as sodium multiplied by 2.5 in the additional nutrition rows', () => {
    render(
      <FoodNutritionSectionCard
        food={{ name: 'Yogurt', category: '', calories: 61, protein: 4, carbs: 4.7, fat: 3.3 }}
        canEdit={false}
        mode="food"
        nutritionalData={{ fiber: 0, sugar: 4.7, saturatedFat: 2.1, sodium: 0.04 }}
        servingSize={100}
        isLoadingDetails={false}
        useQualityAccordion={false}
      />
    );

    expect(screen.getByText('food.foodDetails.salt:0.1g')).toBeTruthy();
  });

  it('scales the salt figure for the serving without touching the sodium input', () => {
    const nutritionalData = { fiber: 0, sugar: 4.7, saturatedFat: 2.1, sodium: 0.04 };
    render(
      <FoodNutritionSectionCard
        food={{ name: 'Yogurt', category: '', calories: 61, protein: 4, carbs: 4.7, fat: 3.3 }}
        canEdit={false}
        mode="food"
        nutritionalData={nutritionalData}
        servingSize={200}
        isLoadingDetails={false}
        useQualityAccordion={false}
      />
    );

    expect(screen.getByText('food.foodDetails.salt:0.2g')).toBeTruthy();
    expect(nutritionalData.sodium).toBe(0.04);
  });
});
