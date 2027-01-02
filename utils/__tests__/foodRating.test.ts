import { rateFood, saltGToSodiumG, sodiumGToSaltG, type FoodRatingInput } from '@/utils/foodRating';

const yogurt: FoodRatingInput = {
  energyKcal: 61,
  proteinG: 4,
  carbsG: 4.7,
  fatG: 3.3,
  saturatedFatG: 2.1,
  sugarsG: 4.7,
  saltG: 0.1,
  fiberG: 0,
};

const balanced: FoodRatingInput = {
  energyKcal: 100,
  proteinG: 2.5,
  fatG: 3,
  saturatedFatG: 1.5,
  sugarsG: 5,
  saltG: 0.3,
  fiberG: 3,
};

describe('rateFood', () => {
  it('uses the public cut points for fat, saturated fat, sugars, salt, fibre and protein', () => {
    const result = rateFood(balanced);

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.figures).toEqual({
      energyKcal: 100,
      proteinG: 2.5,
      fatG: 3,
      saturatedFatG: 1.5,
      sugarsG: 5,
      saltG: 0.3,
      fiberG: 3,
    });
    expect(result.toWatch).toEqual([]);
    expect(result.inFavour.map((item) => [item.nutrient, item.level])).toEqual([
      ['fiber', 'medium'],
      ['fat', 'low'],
      ['saturatedFat', 'low'],
      ['sugars', 'low'],
      ['salt', 'low'],
    ]);
  });

  it('classifies values just above the low maximum and above the high threshold', () => {
    const result = rateFood({
      energyKcal: 100,
      proteinG: 4,
      fatG: 17.6,
      saturatedFatG: 5.1,
      sugarsG: 22.6,
      saltG: 1.6,
      fiberG: 6,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.verdict).toBe('watch');
    expect(result.reason).toEqual({ kind: 'highIn', nutrient: 'saturatedFat' });
    expect(result.toWatch).toEqual([
      { nutrient: 'saturatedFat', level: 'high', grams: 5.1 },
      { nutrient: 'sugars', level: 'high', grams: 22.6 },
      { nutrient: 'salt', level: 'high', grams: 1.6 },
      { nutrient: 'fat', level: 'high', grams: 17.6 },
    ]);
    expect(result.inFavour).toEqual([
      { nutrient: 'protein', level: 'medium', grams: 4, percentOfEnergy: 16 },
      { nutrient: 'fiber', level: 'high', grams: 6 },
    ]);
  });

  it('halves the four watch cut points for a known drink', () => {
    const input: FoodRatingInput = {
      energyKcal: 100,
      proteinG: 0,
      fatG: 2,
      saturatedFatG: 1,
      sugarsG: 5,
      saltG: 0.2,
      isDrink: true,
    };

    const regular = rateFood({ ...input, isDrink: false });
    const drink = rateFood(input);

    expect(regular.status).toBe('rated');
    expect(drink.status).toBe('rated');
    if (regular.status !== 'rated' || drink.status !== 'rated') {
      return;
    }

    expect(regular.toWatch).toEqual([]);
    expect(drink.toWatch.map((item) => [item.nutrient, item.level])).toEqual([
      ['saturatedFat', 'medium'],
      ['sugars', 'medium'],
      ['salt', 'medium'],
      ['fat', 'medium'],
    ]);
  });

  it('computes protein from its share of energy at 12% and 20%', () => {
    const below = rateFood({
      ...yogurt,
      energyKcal: 100,
      proteinG: 2.9,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
      fatG: 0,
      fiberG: 0,
    });
    const source = rateFood({
      ...yogurt,
      energyKcal: 100,
      proteinG: 3,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
      fatG: 0,
      fiberG: 0,
    });
    const high = rateFood({
      ...yogurt,
      energyKcal: 100,
      proteinG: 5,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
      fatG: 0,
      fiberG: 0,
    });

    for (const result of [below, source, high]) {
      expect(result.status).toBe('rated');
    }

    if (below.status !== 'rated' || source.status !== 'rated' || high.status !== 'rated') {
      return;
    }

    expect(below.reason).toEqual({ kind: 'lowInWatch' });
    expect(source.inFavour.find((item) => item.nutrient === 'protein')).toEqual({
      nutrient: 'protein',
      level: 'medium',
      grams: 3,
      percentOfEnergy: 12,
    });
    expect(high.inFavour.find((item) => item.nutrient === 'protein')).toEqual({
      nutrient: 'protein',
      level: 'high',
      grams: 5,
      percentOfEnergy: 20,
    });
    expect(high.reason).toEqual({ kind: 'highIn', nutrient: 'protein' });
  });

  it('converts sodium to salt by 2.5 and milligrams to grams', () => {
    const fromSalt = rateFood({ ...balanced, saltG: 1 });
    const fromSodium = rateFood({ ...balanced, saltG: undefined, sodiumG: 0.4 });
    const fromMilligrams = rateFood({ ...balanced, saltG: undefined, sodiumMg: 400 });

    expect(sodiumGToSaltG(0.4)).toBeCloseTo(1, 10);
    expect(saltGToSodiumG(1)).toBeCloseTo(0.4, 10);

    for (const result of [fromSalt, fromSodium, fromMilligrams]) {
      expect(result.status).toBe('rated');
      if (result.status !== 'rated') {
        continue;
      }

      expect(result.figures.saltG).toBeCloseTo(1, 10);
      expect(result.toWatch).toEqual([
        { nutrient: 'salt', level: 'medium', grams: expect.closeTo(1, 10) },
      ]);
    }
  });

  it('shows the yogurt verdict and points from the sketch', () => {
    const withGoal = rateFood({ ...yogurt, hasProteinGoal: true });
    const withoutGoal = rateFood({ ...yogurt, hasProteinGoal: false });

    expect(withGoal.status).toBe('rated');
    expect(withoutGoal.status).toBe('rated');
    if (withGoal.status !== 'rated' || withoutGoal.status !== 'rated') {
      return;
    }

    expect(withGoal.verdict).toBe('good');
    expect(withGoal.reason).toEqual({ kind: 'proteinGoal' });
    expect(withoutGoal.verdict).toBe('good');
    expect(withoutGoal.reason).toEqual({ kind: 'highIn', nutrient: 'protein' });
    expect(withGoal.inFavour.map((item) => [item.nutrient, item.level])).toEqual([
      ['protein', 'high'],
      ['sugars', 'low'],
      ['salt', 'low'],
    ]);
    expect(withGoal.toWatch.map((item) => [item.nutrient, item.level])).toEqual([
      ['saturatedFat', 'medium'],
      ['fat', 'medium'],
    ]);
    expect(
      withGoal.inFavour.find((item) => item.nutrient === 'protein')?.percentOfEnergy
    ).toBeCloseTo(26.2295, 3);
  });

  it('gives "Fine in moderation" when nothing is high and nothing stands out', () => {
    const result = rateFood({
      ...balanced,
      proteinG: 3.75,
      fiberG: 1,
      fatG: 10,
      saturatedFatG: 2,
      sugarsG: 6,
      saltG: 0.5,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.verdict).toBe('moderation');
    expect(result.reason).toEqual({ kind: 'noHigh' });
  });

  it('gives "Good option" for high fibre or all required watch values low with at most one medium', () => {
    const highFiber = rateFood({
      ...balanced,
      proteinG: 2.5,
      fiberG: 6,
      fatG: 10,
      saturatedFatG: 1,
      sugarsG: 4,
      saltG: 0.2,
    });
    const allLow = rateFood({
      ...balanced,
      proteinG: 0,
      fiberG: undefined,
      fatG: 0,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
      energyKcal: 50,
    });

    expect(highFiber.status).toBe('rated');
    expect(allLow.status).toBe('rated');
    if (highFiber.status !== 'rated' || allLow.status !== 'rated') {
      return;
    }

    expect(highFiber.verdict).toBe('good');
    expect(highFiber.reason).toEqual({ kind: 'highIn', nutrient: 'fiber' });
    expect(allLow.verdict).toBe('good');
    expect(allLow.reason).toEqual({ kind: 'lowInWatch' });
  });

  it('gives "Fine in moderation" to a muesli with three medium to-watch values even with high fibre', () => {
    const result = rateFood({
      energyKcal: 368,
      proteinG: 10,
      carbsG: 60,
      fatG: 8,
      saturatedFatG: 2,
      sugarsG: 10,
      fiberG: 8,
      saltG: 0.2,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.verdict).toBe('moderation');
    expect(result.reason).toEqual({ kind: 'noHigh' });
    expect(result.toWatch.map((item) => [item.nutrient, item.level])).toEqual([
      ['saturatedFat', 'medium'],
      ['sugars', 'medium'],
      ['fat', 'medium'],
    ]);
  });

  it('does not call a food with two medium required watch values a good option just because of high protein', () => {
    const result = rateFood({
      energyKcal: 100,
      proteinG: 5,
      carbsG: 10,
      fatG: 1,
      saturatedFatG: 2,
      sugarsG: 10,
      fiberG: 0,
      saltG: 0.2,
      hasProteinGoal: true,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.verdict).toBe('moderation');
    expect(result.reason).toEqual({ kind: 'noHigh' });
  });

  it('allows one medium required watch value when something is in favour', () => {
    const result = rateFood({
      energyKcal: 100,
      proteinG: 5,
      carbsG: 10,
      fatG: 3,
      saturatedFatG: 2,
      sugarsG: 4,
      fiberG: 0,
      saltG: 0.2,
      hasProteinGoal: true,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.verdict).toBe('good');
    expect(result.reason).toEqual({ kind: 'proteinGoal' });
    expect(result.toWatch.map((item) => [item.nutrient, item.level])).toEqual([
      ['saturatedFat', 'medium'],
    ]);
  });

  it('lists every missing required value without a verdict, and still shows what is there', () => {
    const result = rateFood({
      proteinG: 4,
      fatG: 3.3,
      saturatedFatG: undefined,
      sugarsG: undefined,
      saltG: undefined,
      fiberG: 2,
    });

    expect(result.status).toBe('missing');
    if (result.status !== 'missing') {
      return;
    }

    expect(result.missing).toEqual(['energy', 'saturatedFat', 'sugars', 'salt']);
    expect(result.figures).toEqual({
      proteinG: 4,
      fatG: 3.3,
      fiberG: 2,
    });
    expect(result.inFavour).toEqual([]);
    expect(result.toWatch.map((item) => [item.nutrient, item.level])).toEqual([['fat', 'medium']]);

    const partial = rateFood({
      energyKcal: 100,
      proteinG: 5,
      fatG: 0,
      saturatedFatG: 1.5,
      sugarsG: undefined,
      saltG: 0.3,
      fiberG: 4,
    });
    expect(partial.status).toBe('missing');
    if (partial.status === 'missing') {
      expect(partial.missing).toEqual(['sugars']);
      expect(partial.inFavour.map((item) => item.nutrient)).toEqual([
        'protein',
        'fiber',
        'fat',
        'saturatedFat',
        'salt',
      ]);
      expect(partial.figures.sugarsG).toBeUndefined();
    }
  });

  it('keeps zero as a present value and treats only absent or invalid values as missing', () => {
    const zero = rateFood({
      energyKcal: 0,
      proteinG: 0,
      fatG: 0,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
      fiberG: 0,
    });
    const invalid = rateFood({
      ...balanced,
      sugarsG: null,
    });

    expect(zero.status).toBe('rated');
    if (zero.status === 'rated') {
      expect(zero.figures.sugarsG).toBe(0);
      expect(zero.figures.saltG).toBe(0);
    }

    expect(invalid.status).toBe('missing');
    if (invalid.status === 'missing') {
      expect(invalid.missing).toEqual(['sugars']);
    }
  });

  it('gives no rating to foods counted per serving without a weight, and converts when the weight is known', () => {
    const withoutWeight = rateFood({
      ...yogurt,
      basis: 'per_serving',
    });
    const withWeight = rateFood({
      energyKcal: 122,
      proteinG: 8,
      carbsG: 9.4,
      fatG: 6.6,
      saturatedFatG: 4.2,
      sugarsG: 9.4,
      saltG: 0.2,
      basis: 'per_serving',
      servingWeightG: 200,
    });

    expect(withoutWeight).toEqual({ status: 'notRatable' });
    expect(withWeight.status).toBe('rated');
    if (withWeight.status !== 'rated') {
      return;
    }

    expect(withWeight.figures.energyKcal).toBeCloseTo(61, 10);
    expect(withWeight.figures.proteinG).toBeCloseTo(4, 10);
    expect(withWeight.verdict).toBe('good');
  });

  it('treats missing fat and fibre as optional without turning them into zero', () => {
    const result = rateFood({
      energyKcal: 100,
      proteinG: 2.5,
      saturatedFatG: 0,
      sugarsG: 0,
      saltG: 0,
    });

    expect(result.status).toBe('rated');
    if (result.status !== 'rated') {
      return;
    }

    expect(result.figures.fatG).toBeUndefined();
    expect(result.figures.fiberG).toBeUndefined();
    expect(result.inFavour.map((item) => item.nutrient)).toEqual([
      'saturatedFat',
      'sugars',
      'salt',
    ]);
    expect(result.toWatch).toEqual([]);
  });
});
