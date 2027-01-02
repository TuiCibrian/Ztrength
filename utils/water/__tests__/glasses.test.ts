import {
  filledGlassCount,
  glassDrawings,
  glassesRemainingMl,
  glassesToDraw,
} from '@/utils/water/glasses';

describe('water glasses to draw', () => {
  it('draws one glass per glass amount and caps the drawings at twelve', () => {
    expect(glassesToDraw(3000, 250)).toBe(12);
    expect(glassesToDraw(4000, 250)).toBe(12);
    expect(glassesToDraw(1000, 250)).toBe(4);
    expect(glassesToDraw(3000, 500)).toBe(6);
    expect(glassesToDraw(0, 250)).toBe(0);
    expect(glassesToDraw(1000, 0)).toBe(0);
  });

  it('fills the drawings from the logged millilitres', () => {
    const drawings = glassDrawings(1750, 3000, 250);
    expect(drawings).toHaveLength(12);
    expect(drawings.filter(({ isFull }) => isFull)).toHaveLength(7);
    expect(drawings[7].isEmpty).toBe(true);
    expect(filledGlassCount(1750, 250)).toBe(7);
    expect(glassesRemainingMl(3000, 1750)).toBe(1250);
  });

  it('shows a partly filled glass without counting it as full', () => {
    const [partial] = glassDrawings(100, 1000, 250);
    expect(partial.fill).toBeCloseTo(0.4);
    expect(partial.isFull).toBe(false);
    expect(partial.isEmpty).toBe(false);
  });

  it('never draws more than the cap for a large goal and stays full after it', () => {
    const drawings = glassDrawings(3500, 4000, 250);
    expect(drawings).toHaveLength(12);
    expect(drawings.every(({ isFull }) => isFull)).toBe(true);
    expect(glassesRemainingMl(4000, 3500)).toBe(500);
    expect(glassesRemainingMl(4000, 5000)).toBe(0);
  });
});
