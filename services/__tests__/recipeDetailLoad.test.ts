import {
  buildRecipeIngredientNodes,
  type ResolvedIngredientView,
} from '@/services/recipeDetailLoad';

function foodRow(
  id: string,
  name: string,
  grams: number,
  extra: Partial<ResolvedIngredientView['foods'][number]> = {}
) {
  return {
    row: { id, enteredUnit: null, enteredAmount: null },
    food: { name, deletedAt: null },
    referenceGrams: grams,
    ...extra,
  };
}

describe('buildRecipeIngredientNodes', () => {
  it('keeps direct ingredients, nested recipe ingredients and their amounts', () => {
    const resolved = new Map<string, ResolvedIngredientView>([
      [
        'root',
        {
          foods: [
            foodRow('f1', 'Pechuga de pollo', 400),
            {
              row: { id: 'f2', enteredUnit: 'ml', enteredAmount: 200 },
              food: { name: 'Leche de coco', deletedAt: null },
              referenceGrams: 210,
            },
          ],
          subrecipes: [
            {
              row: { id: 's1', subrecipeMealId: 'sauce', amountG: 100 },
              meal: { name: 'Salsa', deletedAt: null },
              isDeleted: false,
              referenceGrams: 200,
            },
          ],
        },
      ],
      [
        'sauce',
        {
          foods: [foodRow('f3', 'Tomate', 150), foodRow('f4', 'Sal', 5)],
          subrecipes: [],
        },
      ],
    ]);

    const nodes = buildRecipeIngredientNodes('root', resolved);

    expect(nodes).toEqual([
      {
        kind: 'food',
        key: 'food:f1',
        name: 'Pechuga de pollo',
        grams: 400,
        enteredUnit: undefined,
        enteredAmount: undefined,
        isDeleted: false,
      },
      {
        kind: 'food',
        key: 'food:f2',
        name: 'Leche de coco',
        grams: 210,
        enteredUnit: 'ml',
        enteredAmount: 200,
        isDeleted: false,
      },
      {
        kind: 'subrecipe',
        key: 'sub:s1',
        name: 'Salsa',
        grams: 100,
        referenceGrams: 200,
        subrecipeMealId: 'sauce',
        isDeleted: false,
        children: [
          {
            kind: 'food',
            key: 'food:f3',
            name: 'Tomate',
            grams: 150,
            enteredUnit: undefined,
            enteredAmount: undefined,
            isDeleted: false,
          },
          {
            kind: 'food',
            key: 'food:f4',
            name: 'Sal',
            grams: 5,
            enteredUnit: undefined,
            enteredAmount: undefined,
            isDeleted: false,
          },
        ],
      },
    ]);
  });

  it('does not follow deleted or cyclic nested recipes', () => {
    const resolved = new Map<string, ResolvedIngredientView>([
      [
        'root',
        {
          foods: [],
          subrecipes: [
            {
              row: { id: 's1', subrecipeMealId: 'deleted', amountG: 50 },
              meal: { name: 'Old sauce', deletedAt: 123 },
              isDeleted: false,
              referenceGrams: 100,
            },
            {
              row: { id: 's2', subrecipeMealId: 'loop', amountG: 60 },
              meal: { name: 'Loop', deletedAt: null },
              isDeleted: false,
              referenceGrams: 100,
            },
          ],
        },
      ],
      [
        'deleted',
        {
          foods: [foodRow('f1', 'Hidden', 100)],
          subrecipes: [],
        },
      ],
      [
        'loop',
        {
          foods: [foodRow('f2', 'Rice', 100)],
          subrecipes: [
            {
              row: { id: 's3', subrecipeMealId: 'root', amountG: 100 },
              meal: { name: 'Root', deletedAt: null },
              isDeleted: false,
              referenceGrams: 100,
            },
          ],
        },
      ],
    ]);

    const nodes = buildRecipeIngredientNodes('root', resolved);
    const deleted = nodes[0];
    const loop = nodes[1];

    expect(deleted.kind === 'subrecipe' && deleted.isDeleted).toBe(true);
    expect(deleted.kind === 'subrecipe' && deleted.children).toEqual([]);
    expect(loop.kind === 'subrecipe' && loop.children.map((child) => child.key)).toEqual([
      'food:f2',
      'sub:s3',
    ]);
    expect(loop.kind === 'subrecipe' && loop.children[1]).toMatchObject({
      kind: 'subrecipe',
      children: [],
    });
  });

  it('returns no ingredients for a missing recipe', () => {
    expect(buildRecipeIngredientNodes('missing', new Map())).toEqual([]);
  });
});
