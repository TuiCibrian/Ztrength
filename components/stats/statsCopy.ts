import type { MuscleGroupKey } from '@/utils/trainingStats/muscles';
import type { StatsPeriod } from '@/utils/trainingStats/periods';

export const STATS_PERIOD_LABEL_KEYS: Record<StatsPeriod, string> = {
  '30d': 'stats.period.d30',
  '3m': 'stats.period.m3',
  '1y': 'stats.period.y1',
  all: 'stats.period.all',
};

export const STATS_LEGEND_KEYS: Record<StatsPeriod, { current: string; previous: string | null }> =
  {
    '30d': { current: 'stats.legend.d30', previous: 'stats.legend.d30Previous' },
    '3m': { current: 'stats.legend.m3', previous: 'stats.legend.m3Previous' },
    '1y': { current: 'stats.legend.y1', previous: 'stats.legend.y1Previous' },
    all: { current: 'stats.legend.all', previous: null },
  };

export const MUSCLE_GROUP_LABEL_KEYS: Record<MuscleGroupKey, string> = {
  chest: 'stats.muscles.chest',
  back: 'stats.muscles.back',
  shoulders: 'stats.muscles.shoulders',
  legs: 'stats.muscles.legs',
  arms: 'stats.muscles.arms',
  abs: 'stats.muscles.abs',
};
