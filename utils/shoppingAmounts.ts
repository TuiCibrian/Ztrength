import { ML_PER_UNIT } from '@/utils/foodVolume';
import { normalizeShoppingUnit } from '@/utils/shoppingUnits';

export type ShoppingAmount = {
  quantity: number;
  unit: string;
};

export type ShoppingAmountInput = ShoppingAmount & {
  gramsPerMl?: number;
};

type AmountDimension = 'mass' | 'volume' | 'unit';

type AmountGroup = {
  unit: string;
  dimension: AmountDimension;
  quantity: number;
  gramsPerMl?: number;
};

const MASS_IN_GRAMS: Record<string, number> = {
  g: 1,
  kg: 1000,
  oz: 28.349523125,
  lb: 453.59237,
};

const VOLUME_IN_ML: Record<string, number> = {
  ml: 1,
  l: 1000,
  tsp: ML_PER_UNIT.metric.tsp,
  tbsp: ML_PER_UNIT.metric.tbsp,
  cup: ML_PER_UNIT.metric.cup,
  fl_oz: ML_PER_UNIT.metric.fl_oz,
};

const roundAmount = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

function displayUnit(unit: string): string {
  return normalizeShoppingUnit(unit) ?? unit.trim();
}

function unitKey(unit: string): string {
  return normalizeShoppingUnit(unit) ?? unit.trim().toLocaleLowerCase();
}

function dimensionOf(unit: string): AmountDimension {
  const key = unitKey(unit);
  if (MASS_IN_GRAMS[key] !== undefined) {
    return 'mass';
  }

  if (VOLUME_IN_ML[key] !== undefined) {
    return 'volume';
  }

  return 'unit';
}

function validDensity(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function convertedQuantity(
  group: AmountGroup,
  quantity: number,
  unit: string,
  density: number | undefined
): { quantity: number; density?: number } | null {
  const target = unitKey(group.unit);
  const source = unitKey(unit);
  if (target === source) {
    return { quantity };
  }

  const targetDimension = dimensionOf(group.unit);
  const sourceDimension = dimensionOf(unit);
  if (targetDimension === 'mass' && sourceDimension === 'mass') {
    const factor = MASS_IN_GRAMS[target];
    return factor ? { quantity: (quantity * MASS_IN_GRAMS[source]) / factor } : null;
  }

  if (targetDimension === 'volume' && sourceDimension === 'volume') {
    const factor = VOLUME_IN_ML[target];
    return factor ? { quantity: (quantity * VOLUME_IN_ML[source]) / factor } : null;
  }

  const effectiveDensity = density ?? group.gramsPerMl;
  if (
    targetDimension === 'mass' &&
    sourceDimension === 'volume' &&
    validDensity(effectiveDensity)
  ) {
    const grams = quantity * VOLUME_IN_ML[source] * effectiveDensity;
    return { quantity: grams / MASS_IN_GRAMS[target], density: effectiveDensity };
  }

  if (
    targetDimension === 'volume' &&
    sourceDimension === 'mass' &&
    validDensity(effectiveDensity)
  ) {
    const ml = (quantity * MASS_IN_GRAMS[source]) / effectiveDensity;
    return { quantity: ml / VOLUME_IN_ML[target], density: effectiveDensity };
  }

  return null;
}

export function combineShoppingAmounts(inputs: readonly ShoppingAmountInput[]): ShoppingAmount[] {
  const groups: AmountGroup[] = [];
  for (const input of inputs) {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      continue;
    }

    const unit = displayUnit(input.unit);
    if (!unit) {
      continue;
    }

    const density = validDensity(input.gramsPerMl) ? input.gramsPerMl : undefined;
    let merged = false;
    for (const group of groups) {
      const converted = convertedQuantity(group, input.quantity, unit, density);
      if (converted) {
        group.quantity = roundAmount(group.quantity + converted.quantity);
        if (!group.gramsPerMl && converted.density) {
          group.gramsPerMl = converted.density;
        }

        merged = true;
        break;
      }
    }

    if (!merged) {
      groups.push({
        unit,
        dimension: dimensionOf(unit),
        quantity: roundAmount(input.quantity),
        ...(density ? { gramsPerMl: density } : {}),
      });
    }
  }

  return groups.map(({ quantity, unit }) => ({ quantity, unit }));
}

export function shoppingAmountsOf(item: {
  quantity: number;
  unit: string;
  amounts?: readonly ShoppingAmount[];
}): ShoppingAmount[] {
  return item.amounts && item.amounts.length > 0
    ? [...item.amounts]
    : [{ quantity: item.quantity, unit: item.unit }];
}

export function formatShoppingAmounts(
  amounts: readonly ShoppingAmount[],
  formatQuantity: (value: number) => string,
  unitLabel: (unit: string) => string
): string {
  return amounts
    .map((amount) =>
      [formatQuantity(amount.quantity), unitLabel(amount.unit)].filter(Boolean).join(' ')
    )
    .join(' + ');
}

export function shoppingAmountsText(
  item: { quantity: number; unit: string; amounts?: readonly ShoppingAmount[] },
  formatQuantity: (value: number) => string,
  unitLabel: (unit: string) => string
): string {
  return formatShoppingAmounts(shoppingAmountsOf(item), formatQuantity, unitLabel);
}

export function shoppingAmountsSignature(amounts: readonly ShoppingAmount[]): string {
  return JSON.stringify(amounts.map(({ quantity, unit }) => [quantity, unit]));
}
