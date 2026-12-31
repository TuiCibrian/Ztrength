export type ReorderUnit = { key: string; ids: string[] };

export function buildUnits(items: readonly { id: string; groupId?: string }[]): ReorderUnit[] {
  const units: ReorderUnit[] = [];
  items.forEach((item, index) => {
    const previous = items[index - 1];
    if (item.groupId && previous?.groupId === item.groupId) {
      units[units.length - 1].ids.push(item.id);
    } else {
      units.push({ key: item.id, ids: [item.id] });
    }
  });

  return units;
}

export function moveUnit(units: readonly ReorderUnit[], from: number, to: number): string[] {
  const next = [...units];
  const [unit] = next.splice(from, 1);
  if (unit) {
    next.splice(Math.max(0, Math.min(units.length - 1, to)), 0, unit);
  }

  return next.flatMap((candidate) => candidate.ids);
}

export function targetIndex(heights: readonly number[], from: number, offset: number): number {
  'worklet';
  let to = from;
  let passed = 0;
  while (to + 1 < heights.length && offset > passed + heights[to + 1] / 2) {
    passed += heights[to + 1];
    to += 1;
  }

  while (to > 0 && to <= from && -offset > passed + heights[to - 1] / 2) {
    passed += heights[to - 1];
    to -= 1;
  }

  return to;
}

export function restingOffset(heights: readonly number[], from: number, to: number): number {
  'worklet';
  let offset = 0;
  for (let index = from + 1; index <= to; index += 1) {
    offset += heights[index];
  }

  for (let index = to; index < from; index += 1) {
    offset -= heights[index];
  }

  return offset;
}

export function shiftFor(index: number, from: number, to: number, draggedHeight: number): number {
  'worklet';
  if (index > from && index <= to) {
    return -draggedHeight;
  }

  if (index < from && index >= to) {
    return draggedHeight;
  }

  return 0;
}

export function reorderResult(
  items: readonly { id: string }[],
  order: readonly string[]
): { orderedIds: string[]; removedIds: string[] } {
  const kept = new Set(order);

  return {
    orderedIds: [...order],
    removedIds: items.filter((item) => !kept.has(item.id)).map((item) => item.id),
  };
}
