import { render, screen, waitFor } from '@testing-library/react';

import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';

let capturedRating: {
  status: string;
  verdict?: string;
  reason?: { kind: string };
  missing?: string[];
  figures?: Record<string, number | undefined>;
} | null = null;

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', resolvedLanguage: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false, isAiConfigured: true }),
}));
jest.mock('@/hooks/useHasProteinGoal', () => ({ useHasProteinGoal: () => true }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/nutrition/FoodLogDateTime', () => ({ FoodLogDateTime: () => null }));
jest.mock('@/components/nutrition/PlatedFoodLogSummary', () => ({
  PlatedFoodLogSummary: () => null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: () => null,
}));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({ foodRating }: { foodRating?: typeof capturedRating }) => {
    capturedRating = foodRating ?? null;
    return (
      <div>
        {foodRating ? (
          <div>
            {`rating ${foodRating.status}${foodRating.verdict ? ` ${foodRating.verdict}` : ''}${
              foodRating.reason ? ` ${foodRating.reason.kind}` : ''
            }${foodRating.missing ? ` ${foodRating.missing.join(',')}` : ''}`}
          </div>
        ) : (
          <div>no-rating</div>
        )}
      </div>
    );
  },
}));

const nutrients = {
  calories: 122,
  protein: 8,
  carbs: 9.4,
  fat: 6.6,
  fiber: 0,
  alcohol: 0,
};

function makeLog({
  id = 'log-1',
  groupId,
  loggedMealName,
  micros = { saturatedFat: 4.2, sugar: 9.4, sodium: 0.08 },
}: {
  id?: string;
  groupId?: string;
  loggedMealName?: string;
  micros?: Record<string, number>;
} = {}) {
  return {
    id,
    date: Date.UTC(2026, 11, 30, 12),
    timezone: null,
    groupId,
    loggedMealName,
    getConsumedMicros: jest.fn(async () => micros),
  };
}

function makeEntry(overrides: Record<string, unknown> = {}) {
  return {
    log: makeLog(),
    food: null,
    nutrients,
    gramWeight: 200,
    displayName: 'Yogurt',
    mealType: 'breakfast',
    ...overrides,
  } as unknown as React.ComponentProps<typeof FoodMealDetailsModal>['entry'];
}

describe('FoodMealDetailsModal rating', () => {
  beforeEach(() => {
    capturedRating = null;
  });

  it('rates a single diary food per 100 g from the numbers of its log', async () => {
    render(
      <FoodMealDetailsModal visible onClose={jest.fn()} onSaved={jest.fn()} entry={makeEntry()} />
    );

    expect(await screen.findByText('rating rated good proteinGoal')).toBeTruthy();
    expect(capturedRating?.figures?.energyKcal).toBeCloseTo(61, 10);
    expect(capturedRating?.figures?.proteinG).toBeCloseTo(4, 10);
    expect(capturedRating?.figures?.saturatedFatG).toBeCloseTo(2.1, 10);
    expect(capturedRating?.figures?.saltG).toBeCloseTo(0.1, 10);
  });

  it('falls back to the linked food per 100 g when the log has no gram weight', async () => {
    const food = {
      calories: 61,
      protein: 4,
      carbs: 4.7,
      fat: 3.3,
      fiber: 0,
      micros: { saturatedFat: 2.1, sugar: 4.7, sodium: 0.04 },
      resolvedNutritionBasis: 'per_100g',
    };
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeEntry({ gramWeight: 0, food })}
      />
    );

    expect(await screen.findByText('rating rated good proteinGoal')).toBeTruthy();
    expect(capturedRating?.figures?.saltG).toBeCloseTo(0.1, 10);
  });

  it('names missing values and gives no verdict when the log does not know them', async () => {
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeEntry({ log: makeLog({ micros: { saturatedFat: 4.2 } }) })}
      />
    );

    expect(await screen.findByText('rating missing sugars,salt')).toBeTruthy();
    expect(capturedRating?.verdict).toBeUndefined();
  });

  it('shows no rating for a grouped meal', async () => {
    const log = makeLog({ groupId: 'group-1', loggedMealName: 'Lunch' });
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeEntry({ log })}
      />
    );

    await waitFor(() => expect(log.getConsumedMicros).toHaveBeenCalled());
    expect(screen.getByText('no-rating')).toBeTruthy();
    expect(capturedRating).toBeNull();
  });

  it('shows no rating when a per-serving log has no per-100 g numbers', async () => {
    render(
      <FoodMealDetailsModal
        visible
        onClose={jest.fn()}
        onSaved={jest.fn()}
        entry={makeEntry({
          gramWeight: 0,
          food: { resolvedNutritionBasis: 'per_serving' },
        })}
      />
    );

    await waitFor(() => expect(screen.getByText('no-rating')).toBeTruthy());
    expect(capturedRating).toBeNull();
  });
});
