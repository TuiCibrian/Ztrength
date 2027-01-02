import { mealDraftSchema } from '@/utils/drafts/schemas';

const legacyDraft = {
  mealName: 'Curry',
  mealDescription: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 2,
  defaultPortionName: '',
  servingGrams: 100,
  saveToMyMeals: false,
  isFavorite: false,
  amount: 0,
  ingredients: [],
};

describe('mealDraftSchema recipe fields', () => {
  it('keeps the recipe time, difficulty and ordered steps in a draft', () => {
    const draft = {
      ...legacyDraft,
      recipeMinutes: '35',
      difficulty: 'medium',
      steps: [
        { localId: 's1', id: 'row-1', text: 'Brown the chicken', timerMinutes: '8' },
        { localId: 's2', text: 'Simmer', timerMinutes: '' },
      ],
    };

    expect(mealDraftSchema.parse(draft)).toEqual(draft);
  });

  it('reads a draft stored before the recipe fields existed', () => {
    const parsed = mealDraftSchema.parse(legacyDraft);

    expect(parsed.recipeMinutes).toBeUndefined();
    expect(parsed.difficulty).toBeUndefined();
    expect(parsed.steps).toBeUndefined();
    expect(parsed).toEqual(legacyDraft);
  });

  it('rejects a difficulty that is not one of the three levels', () => {
    expect(mealDraftSchema.safeParse({ ...legacyDraft, difficulty: 'extreme' }).success).toBe(
      false
    );
  });
});
