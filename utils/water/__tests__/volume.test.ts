import {
  formatWaterInUnits,
  formatWaterVolume,
  ML_PER_FLUID_OUNCE,
  mlToWaterDisplay,
  waterDisplayToMl,
} from '@/utils/water/volume';

describe('water volume display', () => {
  it('converts millilitres to litres and fluid ounces only for display', () => {
    expect(mlToWaterDisplay(1750, 'l')).toBe(1.75);
    expect(mlToWaterDisplay(250, 'ml')).toBe(250);
    expect(mlToWaterDisplay(ML_PER_FLUID_OUNCE, 'fl_oz')).toBeCloseTo(1);
    expect(waterDisplayToMl(1.75, 'l')).toBe(1750);
    expect(waterDisplayToMl(1, 'fl_oz')).toBeCloseTo(ML_PER_FLUID_OUNCE);
  });

  it('formats according to the chosen unit system', () => {
    expect(formatWaterVolume('en-US', 1750, 'l')).toBe('1.75 l');
    expect(formatWaterVolume('en-US', 1750, 'ml')).toBe('1750 ml');
    expect(formatWaterVolume('en-US', 500, 'ml')).toBe('500 ml');
    expect(formatWaterVolume('en-US', ML_PER_FLUID_OUNCE, 'fl_oz')).toBe('1 fl oz');
    expect(formatWaterInUnits('en-US', 1750, 'metric')).toBe('1.75 l');
    expect(formatWaterInUnits('en-US', 500, 'metric')).toBe('500 ml');
    expect(formatWaterInUnits('en-US', ML_PER_FLUID_OUNCE, 'imperial')).toBe('1 fl oz');
  });
});
