import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, Text, type TextStyle, View, type ViewStyle } from 'react-native';

import type { Units } from '@/constants/settings';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import {
  type ExerciseTrackingType,
  hasTrackingValues,
  parseExerciseTrackingType,
  resolvedTrackingType,
  type TrackingField,
  trackingFields,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import { setTypeMarkColor } from '@/utils/setTypeMark';
import { isPlated, type PlatedSkin } from '@/utils/skin';
import { formatTrackingDistance, formatTrackingDurationClock } from '@/utils/trackingFormat';
import { isWarmupSet, WARMUP_SET_TYPE, workoutSetBadgeKey } from '@/utils/workoutSetCompletion';

export type SetData = Pick<WorkoutLogSet, 'weight' | 'reps' | 'partials'> & {
  setNumber: number;
  setType?: string;
  setNote?: string;
  isCurrent?: boolean;
  isSkipped?: boolean;
  isWarmup?: boolean;
  durationS?: number | null;
  distanceM?: number | null;
};

const PARTIALS_COLUMN_FLEX = 0.95;

const FIELD_FLEX: Record<TrackingField, number> = {
  weight: 1.3,
  reps: 1,
  duration: 1.25,
  distance: 1.25,
};

const V8_FIELDS: readonly TrackingField[] = ['weight', 'reps'];

function setValues(set: SetData) {
  return {
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
  };
}

export function historyTableFields(
  trackingType: ExerciseTrackingType | string | null | undefined,
  sets: readonly SetData[],
  isPreview = false
): TrackingField[] {
  const parsed = parseExerciseTrackingType(trackingType);
  if (!parsed) {
    return [...V8_FIELDS];
  }

  const base = trackingFields(parsed);
  if (isPreview) {
    return [...base];
  }

  const hasLegacy = sets.some((set) => !hasTrackingValues(parsed, setValues(set)));
  if (!hasLegacy) {
    return [...base];
  }

  const hasTyped = sets.some((set) => hasTrackingValues(parsed, setValues(set)));
  if (!hasTyped) {
    return [...V8_FIELDS];
  }

  return [...new Set([...base, ...V8_FIELDS])];
}

function FieldColumn({ flex, children }: { flex: number; children: ReactNode }) {
  return (
    <View className="min-w-0 items-center px-0.5" style={{ flex }}>
      {children}
    </View>
  );
}

export function SetTableHeader({
  fields,
  trackingType,
  weightUnit,
  isPreview = false,
}: {
  fields: readonly TrackingField[];
  trackingType?: ExerciseTrackingType | string | null;
  weightUnit: string;
  isPreview?: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { skin } = theme;
  const plated = isPlated(skin);
  const textClass = `text-center text-xs font-semibold ${plated ? 'text-text-primary' : 'text-text-secondary'}`;
  const label = (text: string) => <Text className={textClass}>{text}</Text>;
  const weightKind = weightFieldKind(trackingType);
  const fieldLabel = (field: TrackingField) => {
    if (field === 'weight') {
      if (weightKind === 'added') {
        return label(t('workoutSession.addedWeightUnit', { unit: weightUnit }));
      }

      if (weightKind === 'assisted') {
        return label(t('workoutSession.assistedWeightUnit', { unit: weightUnit }));
      }

      return label(t('workoutSession.weight'));
    }

    if (field === 'reps') {
      return label(t('workoutSession.reps'));
    }

    return field === 'duration'
      ? label(t('workoutSession.time'))
      : label(t('workoutSession.distance'));
  };

  return (
    <View
      className="flex-row px-2 py-2"
      style={
        plated
          ? { borderBottomColor: skin.tones.dark.outline, borderBottomWidth: skin.outline.regular }
          : {
              backgroundColor: theme.colors.background.ink3,
              borderBottomColor: theme.colors.border.light,
              borderBottomWidth: theme.borderWidth.thin,
            }
      }
    >
      <View className={`items-center ${plated ? 'w-8' : 'w-6'}`}>{label('#')}</View>
      {fields.map((field) => (
        <FieldColumn key={field} flex={FIELD_FLEX[field]}>
          {fieldLabel(field)}
        </FieldColumn>
      ))}
      {!isPreview && fields.includes('reps') ? (
        <FieldColumn flex={PARTIALS_COLUMN_FLEX}>{label(t('workoutSession.partials'))}</FieldColumn>
      ) : null}
    </View>
  );
}

type SetRowLook = {
  rowStyle: ViewStyle;
  indexClass: string;
  badgeClass: string;
  badgeStyle: ViewStyle;
  badgeInk: string;
  weightClass: string;
  repsClass: string;
  partialsClass: string;
  valueStyle: StyleProp<TextStyle>;
  partialsStyle: StyleProp<TextStyle>;
};

type SetState = {
  isCramped: boolean;
  isHighlighted: boolean;
  isSkipped: boolean;
  isWarmup: boolean;
  hasPartials: boolean;
};

function platedLook(
  theme: Theme,
  skin: PlatedSkin,
  displayFont: StyleProp<TextStyle>,
  { isCramped, isHighlighted, isSkipped, isWarmup }: SetState
): SetRowLook {
  const sticker = isHighlighted ? skin.tones.yellow : null;
  const badge = skin.tones[isWarmup ? 'orange' : 'paper'];
  const restingColor = isSkipped ? theme.colors.text.tertiary : theme.colors.text.primary;
  const valueStyle = [{ color: sticker?.ink ?? restingColor }, displayFont];

  return {
    rowStyle: {
      backgroundColor: sticker?.fill,
      borderColor: sticker?.outline ?? 'transparent',
      borderRadius: theme.borderRadius.tag,
      borderWidth: skin.outline.regular,
    },
    indexClass: 'w-8',
    badgeClass: 'h-6 w-6',
    badgeStyle: {
      backgroundColor: badge.fill,
      borderColor: badge.outline,
      borderRadius: theme.borderRadius.tag,
      borderWidth: skin.outline.regular,
    },
    badgeInk: badge.ink,
    weightClass: `${isCramped ? 'text-sm' : 'text-base'} pr-1 tabular-nums`,
    repsClass: 'pr-1 text-base tabular-nums',
    partialsClass: 'pr-1 text-sm tabular-nums',
    valueStyle,
    partialsStyle: valueStyle,
  };
}

function flatLook(
  theme: Theme,
  { isCramped, isHighlighted, isSkipped, hasPartials }: SetState
): SetRowLook {
  let valueColor = theme.colors.text.secondary;
  if (isSkipped) {
    valueColor = theme.colors.text.tertiary;
  } else if (isHighlighted) {
    valueColor = theme.colors.text.primary;
  }

  const marksPartials = hasPartials && !isSkipped;

  return {
    rowStyle: {
      paddingVertical: theme.spacing.padding['1half'],
      borderRadius: theme.borderRadius.sm,
      backgroundColor: isHighlighted ? theme.colors.accent.primary10 : 'transparent',
      borderWidth: isHighlighted ? theme.borderWidth.thin : 0,
      borderColor: isHighlighted ? theme.colors.accent.primary20 : 'transparent',
    },
    indexClass: 'w-6',
    badgeClass: 'h-5 w-5 rounded-full',
    badgeStyle: {
      backgroundColor: isHighlighted ? theme.colors.accent.primary : theme.colors.background.tint,
    },
    badgeInk: isHighlighted ? theme.colors.text.onAccent : theme.colors.text.secondary,
    weightClass: `${isCramped ? 'text-sm' : 'text-base'} font-semibold tabular-nums`,
    repsClass: 'text-base font-semibold tabular-nums',
    partialsClass: 'text-sm tabular-nums',
    valueStyle: { color: valueColor },
    partialsStyle: {
      color: marksPartials ? theme.colors.accent.primary : theme.colors.text.tertiary,
      fontWeight: marksPartials
        ? theme.typography.fontWeight.bold
        : theme.typography.fontWeight.normal,
    },
  };
}

type SetRowProps = {
  set: SetData;
  fields: readonly TrackingField[];
  trackingType?: ExerciseTrackingType | string | null;
  units?: Units;
  isPreview?: boolean;
  weightUnitSuffix?: string;
};

export function SetRow({
  set,
  fields,
  trackingType,
  units = 'metric',
  isPreview = false,
  weightUnitSuffix = '',
}: SetRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { locale } = useFormatAppNumber();
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const isSkipped = set.isSkipped ?? false;
  const partials = set.partials ?? 0;
  const setType = set.setType ?? (set.isWarmup ? WARMUP_SET_TYPE : 'normal');
  const badgeKey = workoutSetBadgeKey(setType);
  const parsedType = parseExerciseTrackingType(trackingType);
  const resolved = parsedType ? resolvedTrackingType(parsedType, setValues(set)) : null;
  let rowFields: readonly TrackingField[] = V8_FIELDS;
  if (parsedType && resolved) {
    rowFields = trackingFields(resolved);
  }

  const state: SetState = {
    isCramped,
    isHighlighted: (set.isCurrent ?? false) && !isSkipped,
    isSkipped,
    isWarmup: set.isWarmup ?? isWarmupSet({ setType }),
    hasPartials: partials > 0,
  };
  const platedSkin = isPlated(theme.skin) ? theme.skin : null;
  const look = platedSkin
    ? platedLook(theme, platedSkin, displayFont, state)
    : flatLook(theme, state);
  let badgeGround = state.isHighlighted
    ? theme.colors.accent.primary
    : theme.colors.background.tint;
  if (platedSkin) {
    badgeGround = platedSkin.tones[state.isWarmup ? 'orange' : 'paper'].fill;
  }

  const badgeColor = badgeKey
    ? (setTypeMarkColor(theme, setType, badgeGround) ?? look.badgeInk)
    : look.badgeInk;
  const struck = { textDecorationLine: isSkipped ? ('line-through' as const) : ('none' as const) };
  const fieldText = (field: TrackingField): string => {
    if (!rowFields.includes(field)) {
      return isPreview ? '' : '-';
    }

    if (field === 'weight') {
      return `${set.weight}${weightUnitSuffix}`;
    }

    if (field === 'reps') {
      return String(set.reps);
    }

    if (field === 'duration') {
      return set.durationS == null ? '' : formatTrackingDurationClock(set.durationS);
    }

    return set.distanceM == null
      ? ''
      : formatTrackingDistance(trackingType, set.distanceM, units, locale ?? 'en-US');
  };

  return (
    <View>
      <View
        className="flex-row items-center py-1.5"
        style={[look.rowStyle, { opacity: isSkipped ? 0.7 : 1 }]}
      >
        <View className={`items-center ${look.indexClass}`}>
          <View
            className={`items-center justify-center ${look.badgeClass}`}
            style={look.badgeStyle}
          >
            <Text className="text-xs font-semibold" style={[{ color: badgeColor }, struck]}>
              {badgeKey ? t(badgeKey) : set.setNumber}
            </Text>
          </View>
        </View>
        {fields.map((field) => (
          <FieldColumn key={field} flex={FIELD_FLEX[field]}>
            <Text
              className={field === 'weight' ? look.weightClass : look.repsClass}
              style={[look.valueStyle, struck]}
            >
              {fieldText(field)}
            </Text>
          </FieldColumn>
        ))}
        {!isPreview && fields.includes('reps') ? (
          <FieldColumn flex={PARTIALS_COLUMN_FLEX}>
            <Text className={look.partialsClass} style={[look.partialsStyle, struck]}>
              {partials > 0 ? `+${partials}` : '-'}
            </Text>
          </FieldColumn>
        ) : null}
      </View>
      {set.setNote ? (
        <Text className="px-2 py-1 text-sm text-text-secondary">{set.setNote}</Text>
      ) : null}
    </View>
  );
}
