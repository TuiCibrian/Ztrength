import { waterRules } from './rules';

export type GlassDrawing = {
  index: number;
  fill: number;
  isFull: boolean;
  isEmpty: boolean;
};

function isValidAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function glassesToDraw(
  goalMl: number,
  glassMl: number,
  maxDrawn = waterRules.glasses.maxDrawn
): number {
  if (!isValidAmount(goalMl) || !isValidAmount(glassMl) || maxDrawn < 1) {
    return 0;
  }

  return Math.min(Math.trunc(maxDrawn), Math.max(1, Math.ceil(goalMl / glassMl)));
}

export function glassFillFraction(drunkMl: number, index: number, glassMl: number): number {
  if (!isValidAmount(glassMl) || index < 0) {
    return 0;
  }

  const amount = Number.isFinite(drunkMl) ? Math.max(0, drunkMl) : 0;
  return Math.min(1, Math.max(0, (amount - index * glassMl) / glassMl));
}

export function glassDrawings(
  drunkMl: number,
  goalMl: number,
  glassMl: number,
  maxDrawn = waterRules.glasses.maxDrawn
): GlassDrawing[] {
  const count = glassesToDraw(goalMl, glassMl, maxDrawn);
  return Array.from({ length: count }, (_, index) => {
    const fill = glassFillFraction(drunkMl, index, glassMl);
    return { index, fill, isFull: fill >= 1, isEmpty: fill <= 0 };
  });
}

export function filledGlassCount(drunkMl: number, glassMl: number): number {
  if (!isValidAmount(glassMl) || !Number.isFinite(drunkMl) || drunkMl <= 0) {
    return 0;
  }

  return Math.floor(drunkMl / glassMl);
}

export function glassesRemainingMl(goalMl: number, drunkMl: number): number {
  if (!Number.isFinite(goalMl) || goalMl <= 0) {
    return 0;
  }

  const drunk = Number.isFinite(drunkMl) ? Math.max(0, drunkMl) : 0;
  return Math.max(0, goalMl - drunk);
}
