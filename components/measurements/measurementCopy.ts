import type { Units } from '@/constants/settings';
import type { MeasurementType } from '@/utils/measurementForm';
import { getHeightUnit, getWeightUnit } from '@/utils/units';

export const MEASUREMENT_COPY: Record<MeasurementType, { nameKey: string; pillKey: string }> = {
  weight: { nameKey: 'measurements.names.weight', pillKey: 'measurements.names.weight' },
  body_fat: { nameKey: 'measurements.names.bodyFat', pillKey: 'measurements.names.fatShort' },
  neck: { nameKey: 'measurements.names.neck', pillKey: 'measurements.names.neck' },
  shoulders: { nameKey: 'measurements.names.shoulders', pillKey: 'measurements.names.shoulders' },
  chest: { nameKey: 'measurements.names.chest', pillKey: 'measurements.names.chest' },
  waist: { nameKey: 'measurements.names.waist', pillKey: 'measurements.names.waist' },
  hips: { nameKey: 'measurements.names.hips', pillKey: 'measurements.names.hips' },
  arms: { nameKey: 'measurements.names.arms', pillKey: 'measurements.names.arms' },
  thighs: { nameKey: 'measurements.names.thighs', pillKey: 'measurements.names.thighs' },
  calves: { nameKey: 'measurements.names.calves', pillKey: 'measurements.names.calves' },
};

export function measurementUnitLabel(type: MeasurementType, units: Units): string {
  if (type === 'weight') {
    return getWeightUnit(units);
  }

  return type === 'body_fat' ? '%' : getHeightUnit(units);
}
