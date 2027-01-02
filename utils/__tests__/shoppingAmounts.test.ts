import {
  combineShoppingAmounts,
  formatShoppingAmounts,
  shoppingAmountsOf,
  shoppingAmountsText,
} from '@/utils/shoppingAmounts';

describe('shoppingAmounts', () => {
  it('sums the same unit and units that convert surely', () => {
    expect(
      combineShoppingAmounts([
        { quantity: 400, unit: 'g' },
        { quantity: 300, unit: 'g' },
      ])
    ).toEqual([{ quantity: 700, unit: 'g' }]);
    expect(
      combineShoppingAmounts([
        { quantity: 1, unit: 'kg' },
        { quantity: 500, unit: 'g' },
      ])
    ).toEqual([{ quantity: 1.5, unit: 'kg' }]);
    expect(
      combineShoppingAmounts([
        { quantity: 500, unit: 'g' },
        { quantity: 1, unit: 'kg' },
      ])
    ).toEqual([{ quantity: 1500, unit: 'g' }]);
    expect(
      combineShoppingAmounts([
        { quantity: 250, unit: 'ml' },
        { quantity: 1, unit: 'l' },
      ])
    ).toEqual([{ quantity: 1250, unit: 'ml' }]);
    expect(
      combineShoppingAmounts([
        { quantity: 2, unit: 'pcs' },
        { quantity: 3, unit: 'pcs' },
      ])
    ).toEqual([{ quantity: 5, unit: 'pcs' }]);
  });

  it('keeps two amounts when units do not convert surely', () => {
    expect(
      combineShoppingAmounts([
        { quantity: 200, unit: 'ml' },
        { quantity: 150, unit: 'g' },
      ])
    ).toEqual([
      { quantity: 200, unit: 'ml' },
      { quantity: 150, unit: 'g' },
    ]);
    expect(
      combineShoppingAmounts([
        { quantity: 2, unit: 'pcs' },
        { quantity: 300, unit: 'g' },
      ])
    ).toEqual([
      { quantity: 2, unit: 'pcs' },
      { quantity: 300, unit: 'g' },
    ]);
  });

  it('converts between mass and volume when the food density is known', () => {
    const fromVolume = combineShoppingAmounts([
      { quantity: 200, unit: 'ml', gramsPerMl: 1.03 },
      { quantity: 103, unit: 'g' },
    ]);
    expect(fromVolume).toHaveLength(1);
    expect(fromVolume[0].unit).toBe('ml');
    expect(fromVolume[0].quantity).toBeCloseTo(300, 5);

    const fromMass = combineShoppingAmounts([
      { quantity: 150, unit: 'g' },
      { quantity: 200, unit: 'ml', gramsPerMl: 1 },
    ]);
    expect(fromMass).toEqual([{ quantity: 350, unit: 'g' }]);
  });

  it('formats one or several amounts for a row and for sharing', () => {
    expect(shoppingAmountsOf({ quantity: 600, unit: 'g' })).toEqual([{ quantity: 600, unit: 'g' }]);
    expect(
      formatShoppingAmounts(
        [
          { quantity: 200, unit: 'ml' },
          { quantity: 2, unit: 'pcs' },
        ],
        (value) => `${value}`,
        (unit) => unit.toUpperCase()
      )
    ).toBe('200 ML + 2 PCS');
    expect(
      shoppingAmountsText(
        {
          quantity: 200,
          unit: 'ml',
          amounts: [
            { quantity: 200, unit: 'ml' },
            { quantity: 2, unit: 'pcs' },
          ],
        },
        (value) => `${value}`,
        (unit) => unit
      )
    ).toBe('200 ml + 2 pcs');
  });
});
