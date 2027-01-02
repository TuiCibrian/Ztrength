import {
  adjustRecipeServings,
  ingredientRowHasDivider,
  MAX_VIEW_SERVINGS,
  recipeBaseServings,
  recipeKcalPerServing,
  recipeScale,
  scaledRecipeAmount,
  stepMatchedIngredients,
} from '@/utils/recipeDetail';

describe('recipe detail math', () => {
  it('reads stored servings with a safe fallback', () => {
    expect(recipeBaseServings({ recipeServingsCount: 2 })).toBe(2);
    expect(recipeBaseServings({ recipeServingsCount: 2.4 })).toBe(2);
    expect(recipeBaseServings({ recipeServingsCount: 0 })).toBe(1);
    expect(recipeBaseServings({})).toBe(1);
  });

  it('scales ingredients for the view servings without touching the recipe', () => {
    const scale = recipeScale(2, 3);
    expect(scale).toBe(1.5);
    expect(scaledRecipeAmount(400, scale)).toBe(600);
    expect(scaledRecipeAmount(0, scale)).toBe(0);
    expect(recipeScale(0, 2)).toBe(0);
  });

  it('keeps the calories per serving of the stored recipe', () => {
    expect(recipeKcalPerServing(1080, 2)).toBe(540);
    expect(recipeKcalPerServing(0, 2)).toBe(0);
    expect(recipeKcalPerServing(500, 0)).toBe(0);
  });

  it('steps the view servings within bounds', () => {
    expect(adjustRecipeServings(1, -1)).toBe(1);
    expect(adjustRecipeServings(2, 1)).toBe(3);
    expect(adjustRecipeServings(MAX_VIEW_SERVINGS, 1)).toBe(MAX_VIEW_SERVINGS);
  });

  it('draws a divider under every ingredient except the last visual row', () => {
    expect(ingredientRowHasDivider(false, false)).toBe(true);
    expect(ingredientRowHasDivider(true, false)).toBe(false);
    expect(ingredientRowHasDivider(false, true)).toBe(true);
    expect(ingredientRowHasDivider(true, true)).toBe(true);
  });
});

describe('matching ingredients named in a step', () => {
  const ingredients = [
    { id: 'chicken', name: 'Pechuga de pollo' },
    { id: 'oil', name: 'Aceite de oliva' },
    { id: 'salt', name: 'Sal' },
    { id: 'rice', name: 'Arroz' },
  ];

  it('finds the ingredients whose own word appears in the step text', () => {
    expect(
      stepMatchedIngredients(
        'Dora el pollo en la sartén con una cucharada de aceite, a fuego medio.',
        ingredients
      ).map((item) => item.id)
    ).toEqual(['chicken', 'oil']);
  });

  it('ignores accents and case', () => {
    expect(stepMatchedIngredients('AÑADE EL ARROZ', ingredients).map((item) => item.id)).toEqual([
      'rice',
    ]);
  });

  it('does not match a word inside another word or a connector', () => {
    expect(stepMatchedIngredients('Saltea las verduras de la sartén', ingredients)).toEqual([]);
  });

  it('returns none for an empty step or unnamed ingredients', () => {
    expect(stepMatchedIngredients('', ingredients)).toEqual([]);
    expect(stepMatchedIngredients('pollo', [{ id: 'x', name: '' }])).toEqual([]);
  });
});
