import type { WeeklyAverageLevel } from '@/utils/trainingStats/weeklyAverage';

export type MuscleLevelColorTokens = {
  muscleLevels: Record<WeeklyAverageLevel, string>;
  muscleLevelOutline?: string;
  muscleLevelInactive?: string;
};

export function muscleLevelColors(
  colors: MuscleLevelColorTokens
): Record<WeeklyAverageLevel, string> {
  return {
    none: colors.muscleLevels.none,
    blue: colors.muscleLevels.blue,
    yellow: colors.muscleLevels.yellow,
    green: colors.muscleLevels.green,
    orange: colors.muscleLevels.orange,
  };
}

export function muscleLevelOutline(colors: MuscleLevelColorTokens): string | null {
  const outline = colors.muscleLevelOutline;

  return outline && outline !== 'transparent' ? outline : null;
}

export function muscleLevelInactive(colors: MuscleLevelColorTokens): string {
  return colors.muscleLevelInactive ?? colors.muscleLevels.none;
}
