import { useMemo } from 'react';
import { View } from 'react-native';

import BodyHighlighter from '@/components/BodyHighlighter';
import { GenericCard } from '@/components/cards/GenericCard';
import { MuscleLevelLegend } from '@/components/stats/MuscleLevelLegend';
import { muscleLevelColors, muscleLevelInactive } from '@/components/stats/muscleLevels';
import { useTheme } from '@/hooks/useTheme';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import {
  MUSCLE_SLUGS,
  type MuscleSlugPeriodStats,
  SLUG_TO_MUSCLE_GROUP,
} from '@/utils/trainingStats/muscles';

const BODY_MAP_SCALE = 0.72;

type MuscleBodyMapProps = {
  stats: MuscleSlugPeriodStats;
  onSelectSlug: (slug: MuscleSlug) => void;
};

export function MuscleBodyMap({ stats, onSelectSlug }: MuscleBodyMapProps) {
  const theme = useTheme();
  const colors = useMemo(() => muscleLevelColors(theme.colors), [theme.colors]);
  const inactiveColor = muscleLevelInactive(theme.colors);
  const slugColors = useMemo(() => {
    const map = new Map<MuscleSlug, string>();
    for (const slug of MUSCLE_SLUGS) {
      map.set(
        slug,
        SLUG_TO_MUSCLE_GROUP[slug] === null ? inactiveColor : colors[stats.shown[slug].level]
      );
    }

    return map;
  }, [colors, inactiveColor, stats]);

  return (
    <GenericCard variant="flat">
      <View className="p-4">
        <BodyHighlighter
          slugColors={slugColors}
          scale={BODY_MAP_SCALE}
          onMusclePress={onSelectSlug}
        />
        <MuscleLevelLegend />
      </View>
    </GenericCard>
  );
}
