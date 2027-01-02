import type { Units } from '@/constants/settings';
import { formatAppRoundedDecimal } from '@/utils/formatAppNumber';

export const ML_PER_FLUID_OUNCE = 29.5735295625;

export type WaterVolumeUnit = 'ml' | 'l' | 'fl_oz';

export const WATER_VOLUME_LABELS: Record<WaterVolumeUnit, string> = {
  ml: 'ml',
  l: 'l',
  fl_oz: 'fl oz',
};

const WATER_VOLUME_DIGITS: Record<WaterVolumeUnit, number> = {
  ml: 0,
  l: 2,
  fl_oz: 1,
};

export function mlToWaterDisplay(ml: number, unit: WaterVolumeUnit): number {
  if (unit === 'l') {
    return ml / 1000;
  }

  if (unit === 'fl_oz') {
    return ml / ML_PER_FLUID_OUNCE;
  }

  return ml;
}

export function waterDisplayToMl(value: number, unit: WaterVolumeUnit): number {
  if (unit === 'l') {
    return value * 1000;
  }

  if (unit === 'fl_oz') {
    return value * ML_PER_FLUID_OUNCE;
  }

  return value;
}

export function formatWaterVolume(locale: string, ml: number, unit: WaterVolumeUnit): string {
  const value = Number.isFinite(ml) ? ml : 0;
  const digits = WATER_VOLUME_DIGITS[unit];
  return `${formatAppRoundedDecimal(locale, mlToWaterDisplay(value, unit), digits)} ${WATER_VOLUME_LABELS[unit]}`;
}

export function formatWaterInUnits(locale: string, ml: number, units: Units): string {
  if (units === 'imperial') {
    return formatWaterVolume(locale, ml, 'fl_oz');
  }

  return Math.abs(ml) >= 1000
    ? formatWaterVolume(locale, ml, 'l')
    : formatWaterVolume(locale, ml, 'ml');
}
