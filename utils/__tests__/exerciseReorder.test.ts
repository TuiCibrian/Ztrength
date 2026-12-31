import {
  buildUnits,
  moveUnit,
  reorderResult,
  restingOffset,
  shiftFor,
  targetIndex,
} from '@/utils/exerciseReorder';

const items = [
  { id: 'a' },
  { id: 'b', groupId: 'g' },
  { id: 'c', groupId: 'g' },
  { id: 'd' },
  { id: 'e', groupId: 'g' },
];

describe('exerciseReorder', () => {
  it('joins only adjacent members of a superset', () => {
    expect(buildUnits(items).map((unit) => unit.ids)).toEqual([['a'], ['b', 'c'], ['d'], ['e']]);
  });

  it('moves a superset as one block', () => {
    expect(moveUnit(buildUnits(items), 1, 0)).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(moveUnit(buildUnits(items), 0, 1)).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(moveUnit(buildUnits(items), 3, 9)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('changes target once the drag passes half of a neighbour, whatever its height', () => {
    const heights = [70, 140, 70, 70];
    expect(targetIndex(heights, 0, 69)).toBe(0);
    expect(targetIndex(heights, 0, 71)).toBe(1);
    expect(targetIndex(heights, 0, 176)).toBe(2);
    expect(targetIndex(heights, 0, 5000)).toBe(3);
    expect(targetIndex(heights, 3, -34)).toBe(3);
    expect(targetIndex(heights, 3, -36)).toBe(2);
    expect(targetIndex(heights, 3, -141)).toBe(1);
    expect(targetIndex(heights, 3, -5000)).toBe(0);
  });

  it('places the dragged block and makes room for it', () => {
    const heights = [70, 140, 70];
    expect(restingOffset(heights, 0, 2)).toBe(210);
    expect(restingOffset(heights, 2, 0)).toBe(-210);
    expect([0, 1, 2].map((index) => shiftFor(index, 0, 2, 70))).toEqual([0, -70, -70]);
    expect([0, 1, 2].map((index) => shiftFor(index, 2, 1, 70))).toEqual([0, 70, 0]);
  });

  it('reports what is left and what was removed', () => {
    expect(reorderResult(items, ['c', 'a'])).toEqual({
      orderedIds: ['c', 'a'],
      removedIds: ['b', 'd', 'e'],
    });
  });
});
