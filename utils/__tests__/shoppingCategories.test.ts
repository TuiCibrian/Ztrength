import {
  inferShoppingCategory,
  SHOPPING_CATEGORY_IDS,
  SHOPPING_CATEGORY_LANGUAGE_CODES,
  SHOPPING_FOOD_CATEGORY_TABLE,
} from '@/utils/shoppingCategories';

describe('shoppingCategories', () => {
  it('lists categories in the order of the shopping list', () => {
    expect(SHOPPING_CATEGORY_IDS).toEqual([
      'meat_fish',
      'pantry',
      'produce',
      'dairy',
      'bakery',
      'frozen',
      'drinks',
      'other',
    ]);
  });

  it('keeps food words for each of the ten languages', () => {
    expect(SHOPPING_CATEGORY_LANGUAGE_CODES).toHaveLength(10);
    for (const language of SHOPPING_CATEGORY_LANGUAGE_CODES) {
      const table = SHOPPING_FOOD_CATEGORY_TABLE[language];
      for (const category of SHOPPING_CATEGORY_IDS.filter((id) => id !== 'other')) {
        expect(table[category].length).toBeGreaterThan(0);
      }
    }
  });

  it('infers categories from the sketch examples and despite case or accents', () => {
    expect(inferShoppingCategory('Pechuga de pollo')).toBe('meat_fish');
    expect(inferShoppingCategory('PECHUGA DE POLLO')).toBe('meat_fish');
    expect(inferShoppingCategory('Arroz')).toBe('pantry');
    expect(inferShoppingCategory('Leche de coco')).toBe('pantry');
    expect(inferShoppingCategory('Tortillas de trigo')).toBe('pantry');
    expect(inferShoppingCategory('Pimiento rojo')).toBe('produce');
    expect(inferShoppingCategory('Cebolla')).toBe('produce');
    expect(inferShoppingCategory('Plátano')).toBe('produce');
    expect(inferShoppingCategory('Leche')).toBe('dairy');
    expect(inferShoppingCategory('Pan integral')).toBe('bakery');
    expect(inferShoppingCategory('Helado de vainilla')).toBe('frozen');
    expect(inferShoppingCategory('Agua mineral')).toBe('drinks');
    expect(inferShoppingCategory('Chocolate')).toBe('other');
    expect(inferShoppingCategory('')).toBe('other');
  });

  it.each([
    ['Chicken', 'milk', 'bread', 'apple', 'rice', 'water', 'ice cream', 'mystery'],
    ['Pollo', 'queso', 'pan', 'manzana', 'arroz', 'agua', 'helado', 'misterio'],
    ['Hähnchen', 'Käse', 'Brot', 'Apfel', 'Reis', 'Wasser', 'Eis', 'Rätsel'],
    ['Poulet', 'fromage', 'pain', 'pomme', 'riz', 'eau', 'glace', 'mystère'],
    ['Pollo', 'formaggio', 'pane', 'mela', 'riso', 'acqua', 'gelato', 'mistero'],
    ['Kip', 'kaas', 'brood', 'appel', 'rijst', 'water', 'ijs', 'raadsel'],
    ['Kurczak', 'ser', 'chleb', 'jabłko', 'ryż', 'woda', 'lody', 'zagadka'],
    ['Frango', 'queijo', 'pão', 'maçã', 'arroz', 'água', 'sorvete', 'mistério'],
    ['Курица', 'сыр', 'хлеб', 'яблоко', 'рис', 'вода', 'мороженое', 'загадка'],
    ['Tavuk', 'peynir', 'ekmek', 'elma', 'pirinç', 'su', 'dondurma', 'bilmece'],
  ])(
    'recognises a kind of food in each language: %s',
    (meat, dairy, bakery, produce, pantry, drink, frozen, other) => {
      expect(inferShoppingCategory(meat)).toBe('meat_fish');
      expect(inferShoppingCategory(dairy)).toBe('dairy');
      expect(inferShoppingCategory(bakery)).toBe('bakery');
      expect(inferShoppingCategory(produce)).toBe('produce');
      expect(inferShoppingCategory(pantry)).toBe('pantry');
      expect(inferShoppingCategory(drink)).toBe('drinks');
      expect(inferShoppingCategory(frozen)).toBe('frozen');
      expect(inferShoppingCategory(other)).toBe('other');
    }
  );
});
