import { Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { reliefInk, ReliefLayer } from '@/components/skin/ReliefSurface';
import { SkinBox } from '@/components/skin/SkinBox';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { RecordKind, RecordSetValues, SetRecord } from '@/utils/exerciseRecords';
import type { ExerciseTrackingType } from '@/utils/exerciseTracking';
import { isRelief } from '@/utils/skin';
import {
  formatTrackingDistance,
  formatTrackingDurationClock,
  formatTrackingSetSummary,
  formatTrackingWeightSigned,
} from '@/utils/trackingFormat';
import { getWeightUnitI18nKey } from '@/utils/units';

const SUBTITLE_KEYS: Record<RecordKind, string> = {
  weight: 'workoutSession.record.weight',
  least_help: 'workoutSession.record.least_help',
  one_rep_max: 'workoutSession.record.one_rep_max',
  volume: 'workoutSession.record.volume',
  reps: 'workoutSession.record.reps',
  distance: 'workoutSession.record.distance',
  duration: 'workoutSession.record.duration',
};

export function RecordNotice({
  record,
  exerciseName,
  units,
  distanceUnits: distanceUnitsProp,
}: {
  record: SetRecord;
  exerciseName: string;
  units: Units;
  distanceUnits?: Units;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { locale, formatInteger } = useFormatAppNumber();
  const weightUnit = t(getWeightUnitI18nKey(units));
  const distanceUnits = distanceUnitsProp ?? units;
  const trackingType: ExerciseTrackingType | null = record.trackingType;
  const repsLabel = t('workoutSession.repsShort');
  const summary = (values: RecordSetValues) =>
    formatTrackingSetSummary(
      trackingType,
      {
        weight: values.weight ?? 0,
        reps: values.reps ?? 0,
        durationS: values.durationS ?? undefined,
        distanceM: values.distanceM ?? undefined,
      },
      { units, distanceUnits, locale, weightUnit, repsLabel }
    );
  const signedWeight = (value: number) =>
    formatTrackingWeightSigned(trackingType, value, units, locale, weightUnit);
  const repsValue = (value: number) =>
    `${formatInteger(value, { useGrouping: false })} ${repsLabel}`;
  const distanceValue = (value: number) =>
    formatTrackingDistance(trackingType, value, distanceUnits, locale);
  const format = (kind: RecordKind, value: number, values: RecordSetValues) => {
    if (kind === 'weight' || kind === 'least_help') {
      return signedWeight(value);
    }

    if (kind === 'reps') {
      return repsValue(value);
    }

    if (kind === 'duration') {
      return formatTrackingDurationClock(value);
    }

    if (kind === 'distance') {
      return distanceValue(value);
    }

    return summary(values);
  };

  const value = format(record.kind, record.typedValue, record.newSet);
  const previous = format(record.kind, record.previousValue, record.previousSet);
  const relief = isRelief(theme.skin) ? theme.skin.relief : null;
  const reliefInkColor = relief ? reliefInk(relief, 'primary') : null;
  const content = (
    <>
      <Trophy size={theme.iconSize.lg} color={reliefInkColor ?? theme.colors.accent.primary} />
      <View className="min-w-0 flex-1">
        <Text
          className={`text-base font-semibold ${relief ? '' : 'text-text-primary'}`}
          style={reliefInkColor ? { color: reliefInkColor } : undefined}
        >
          {t('workoutSession.record.title', { value })}
        </Text>
        <Text
          className={`text-sm ${relief ? '' : 'text-text-secondary'}`}
          style={reliefInkColor ? { color: reliefInkColor } : undefined}
        >
          {t(SUBTITLE_KEYS[record.kind], { exercise: exerciseName, previous })}
        </Text>
      </View>
    </>
  );
  const card = relief ? (
    <View className="overflow-hidden rounded-card px-4 py-3">
      <ReliefLayer surface="primary" radius={theme.borderRadius.card} />
      <View className="flex-row items-center gap-3">{content}</View>
    </View>
  ) : (
    <SkinBox className="flex-row items-center gap-3 rounded-card border border-border-light bg-bg-card px-4 py-3">
      {content}
    </SkinBox>
  );
  const position = {
    position: 'absolute' as const,
    top: 8,
    left: 12,
    right: 12,
    zIndex: theme.zIndex.overlay,
    elevation: 12,
  };

  if (reduceMotion) {
    return (
      <View
        pointerEvents="none"
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        testID="record-notice"
        style={position}
      >
        {card}
      </View>
    );
  }

  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(160)}
      testID="record-notice"
      style={position}
    >
      {card}
    </Animated.View>
  );
}
