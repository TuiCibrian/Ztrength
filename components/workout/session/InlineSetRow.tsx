import { Check, SkipForward, Timer, Trophy } from 'lucide-react-native';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { PlatedKey } from '@/components/skin/PlatedKey';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { PreviousColumn, Units } from '@/constants/settings';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import {
  distanceFieldScale,
  type ExerciseTrackingType,
  isLegacyTrackingSet,
  setTrackingType,
  type TrackingField,
  trackingFields,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { adjustedFields } from '@/utils/setAdjustment';
import { parseSetPrescription, previousForColumn } from '@/utils/setPrescription';
import { setTypeMarkColor } from '@/utils/setTypeMark';
import { isPlated, isRelief } from '@/utils/skin';
import { formatTrackingSetSummary, sanitizeTrackingDurationText } from '@/utils/trackingFormat';
import { getDistanceUnitLabel, getShortDistanceUnitLabel } from '@/utils/unitConversion';
import {
  FAILURE_SET_TYPE,
  isPerformedWorkoutSet,
  workoutSetBadgeKey,
  workoutSetTypeNameKey,
} from '@/utils/workoutSetCompletion';

import type { SessionSetRowModel } from './sessionModel';
import { draftFromPrevious, type SetDraftField } from './setDraft';
import {
  entryLineColumns,
  isCompactSetTable,
  SET_TABLE_COLUMNS,
  type SetTableColumn,
} from './setTableLayout';

const CHECK_TILE = 28;
const ROW_HEIGHT = 44;
const DURATION_FIELD_WIDTH = 80;

function useCompactSetTable() {
  const { width, fontScale } = useWindowDimensions();
  return isCompactSetTable(width, fontScale);
}

function fieldWidth(field: TrackingField): number {
  return field === 'duration' ? DURATION_FIELD_WIDTH : SET_TABLE_COLUMNS[field];
}

function distanceUnitLabel(
  trackingType: ExerciseTrackingType | string | null | undefined,
  distanceUnits: Units
): string {
  return distanceFieldScale(trackingType) === 'short'
    ? getShortDistanceUnitLabel(distanceUnits)
    : getDistanceUnitLabel(distanceUnits);
}

export function SetTableHeader({
  weightUnit,
  distanceUnits,
  trackingType,
}: {
  weightUnit: string;
  distanceUnits: Units;
  trackingType?: ExerciseTrackingType | string | null;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { locale } = useFormatAppNumber();
  const compact = useCompactSetTable();
  const fields = trackingFields(trackingType);
  const weightKind = weightFieldKind(trackingType);
  const heading = (text: string, width?: number) => (
    <Text
      className={`text-center text-xs font-semibold text-text-tertiary ${width ? '' : 'min-w-0 flex-1'}`}
      style={width ? { width } : undefined}
      numberOfLines={1}
    >
      {text.toLocaleUpperCase(locale)}
    </Text>
  );
  let weightLabel = weightUnit;
  if (weightKind === 'added') {
    weightLabel = t('workoutSession.addedWeightUnit', { unit: weightUnit });
  } else if (weightKind === 'assisted') {
    weightLabel = t('workoutSession.assistedWeightUnit', { unit: weightUnit });
  }

  const cells: Record<SetTableColumn, ReactNode> = {
    set: heading(t('trainingFlow.columns.set'), SET_TABLE_COLUMNS.set),
    previous: heading(t('trainingFlow.columns.previous')),
    spacer: <View className="flex-1" />,
    weight: heading(weightLabel, fieldWidth('weight')),
    reps: heading(t('trainingFlow.columns.reps'), fieldWidth('reps')),
    duration: heading(t('workoutSession.time'), fieldWidth('duration')),
    distance: heading(distanceUnitLabel(trackingType, distanceUnits), fieldWidth('distance')),
    check: (
      <View className="items-center" style={{ width: SET_TABLE_COLUMNS.check }}>
        <Check size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      </View>
    ),
  };
  return (
    <View
      className="flex-row items-center gap-1 px-3"
      style={{ minHeight: 28 }}
      accessibilityElementsHidden
    >
      {entryLineColumns(compact, fields).map((column) => (
        <Fragment key={column}>{cells[column]}</Fragment>
      ))}
    </View>
  );
}

export function InlineSetRow({
  row,
  draft,
  values,
  units,
  distanceUnits: distanceUnitsProp,
  weightUnit,
  previousColumn,
  isCurrent,
  busy,
  isRecord = false,
  invalidField,
  onEdit,
  onComplete,
  onSetType,
  onRunTimer,
}: {
  row: SessionSetRowModel;
  draft?: Partial<SessionDraft>;
  values: SessionDraft;
  units: Units;
  distanceUnits?: Units;
  weightUnit: string;
  previousColumn: PreviousColumn;
  isCurrent: boolean;
  busy: boolean;
  isRecord?: boolean;
  invalidField?: SetDraftField | null;
  onEdit: (patch: Partial<SessionDraft>) => void;
  onComplete: () => void;
  onSetType: () => void;
  onRunTimer?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const relief = isRelief(skin) ? skin.relief : null;
  const { locale, formatInteger } = useFormatAppNumber();
  const distanceUnits = distanceUnitsProp ?? units;
  const compact = useCompactSetTable();
  const { set, workingNumber, prescription } = row;
  const trackingType = setTrackingType(set);
  const fields = trackingFields(trackingType);
  const distanceUnit = distanceUnitLabel(trackingType, distanceUnits);
  const done = isPerformedWorkoutSet(set);
  const skipped = set.completionStatus === 'skipped';
  const appAdjusted = adjustedFields(set.adjustment);
  const editable = !done && !skipped;
  const marked = (field: TrackingField) =>
    (field === 'weight' || field === 'reps') &&
    !done &&
    draft?.[field] === undefined &&
    appAdjusted[field];
  const previous = previousForColumn(prescription, previousColumn);
  const legacyPerformed = done && isLegacyTrackingSet(set.trackingType, set);
  let checkLabel = t('trainingFlow.complete');
  if (done) {
    checkLabel = t('trainingFlow.reopen');
  } else if (skipped) {
    checkLabel = t('trainingFlow.unskip');
  }

  const badgeKey = workoutSetBadgeKey(set.setType);
  const setLabel = badgeKey
    ? t(badgeKey)
    : formatInteger(workingNumber ?? 0, { useGrouping: false });
  const setName = badgeKey
    ? t(workoutSetTypeNameKey(set.setType))
    : t('trainingFlow.setLabel', { number: formatInteger(workingNumber ?? 0) });
  const markColor =
    setTypeMarkColor(theme, set.setType, done && relief ? relief.done.row : undefined) ??
    theme.colors.text.primary;
  const autoFailureRir =
    set.setType === FAILURE_SET_TYPE &&
    parseSetPrescription(set.prescriptionJson)?.failureRir === true;
  const rirText =
    values.rir?.trim() && !(autoFailureRir && values.rir.trim() === '0' && draft?.rir === undefined)
      ? values.rir
      : undefined;

  const softInk = done && relief ? relief.done.soft : theme.colors.text.tertiary;

  const boxed = plated ? !done : false;
  const fieldValue = (field: TrackingField): string => {
    if (field === 'weight') {
      return values.weight ?? '';
    }

    if (field === 'reps') {
      return values.reps ?? '';
    }

    if (field === 'duration') {
      return values.duration ?? '';
    }

    return values.distance ?? '';
  };

  const setFieldValue = (field: TrackingField, text: string) => {
    if (field === 'duration') {
      onEdit({ duration: sanitizeTrackingDurationText(text) });

      return;
    }

    if (field === 'distance') {
      onEdit({ distance: text });

      return;
    }

    if (field === 'weight') {
      onEdit({ weight: text });

      return;
    }

    onEdit({ reps: text });
  };

  const fieldLabel = (field: TrackingField): string => {
    if (field === 'weight') {
      const kind = weightFieldKind(trackingType);

      if (kind === 'added') {
        return t('workoutSession.addedWeightUnit', { unit: weightUnit });
      }

      if (kind === 'assisted') {
        return t('workoutSession.assistedWeightUnit', { unit: weightUnit });
      }

      return t('workoutSession.weight');
    }

    if (field === 'reps') {
      return t('workoutSession.reps');
    }

    return field === 'duration'
      ? t('workoutSession.time')
      : `${t('workoutSession.distance')} (${distanceUnit})`;
  };

  const fieldPlaceholder = (field: TrackingField): string | undefined => {
    if (skipped) {
      return '–';
    }

    if (field === 'duration') {
      return '0:00';
    }

    return field === 'distance' ? '0' : undefined;
  };

  const input = (field: TrackingField, label: string, width: number) => (
    <NumericTextField
      size="cell"
      width={width}
      accessibilityLabel={`${setName}, ${label}`}
      accessibilityHint={marked(field) ? t('trainingFlow.adjustedHint') : undefined}
      testID={`set-${set.id}-${field}`}
      value={skipped ? '' : fieldValue(field)}
      placeholder={fieldPlaceholder(field)}
      editable={editable}
      onChangeText={(text) => setFieldValue(field, text)}
      integer={field === 'reps'}
      time={field === 'duration'}
      action={
        field === 'duration' && onRunTimer && editable
          ? {
              icon: Timer,
              accessibilityLabel: t('workTimer.start'),
              onPress: onRunTimer,
              disabled: !editable,
            }
          : undefined
      }
      marked={marked(field)}
      invalid={invalidField === field}
      surface={boxed}
    />
  );

  const previousText = previous
    ? formatTrackingSetSummary(
        trackingType,
        {
          weight: previous.weightKg,
          reps: previous.reps,
          durationS: previous.durationS,
          distanceM: previous.distanceM,
        },
        {
          units,
          distanceUnits,
          locale,
          weightUnit,
          repsLabel: t('workoutSession.repsShort'),
        }
      )
    : '–';
  const previousLabel = (
    <Text className="text-center text-sm font-medium tabular-nums" style={{ color: softInk }}>
      {compact ? `${t('trainingFlow.columns.previous')}: ${previousText}` : previousText}
    </Text>
  );
  const previousCell =
    previous && editable ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${setName}, ${t('trainingFlow.usePrevious')}, ${previousText}`}
        onPress={() =>
          onEdit(draftFromPrevious(values, previous, units, locale, trackingType, distanceUnits))
        }
        className="min-w-0 flex-1 justify-center active:opacity-70"
        style={{ minHeight: ROW_HEIGHT }}
        testID={`set-${set.id}-previous`}
      >
        {previousLabel}
      </Pressable>
    ) : (
      <View className="min-w-0 flex-1 justify-center">{previousLabel}</View>
    );

  let markFill = relief ? relief.quiet.mark : theme.colors.background.ink10;
  let markInk = theme.colors.text.secondary;
  if (done) {
    markFill = relief ? relief.done.mark : theme.colors.accent.primary;
    markInk = relief ? relief.done.ink : theme.colors.text.onAccent;
  }

  const MarkIcon = skipped ? SkipForward : Check;
  let keyTone: 'primary' | 'yellow' | 'dark' = 'dark';
  if (done) {
    keyTone = 'primary';
  } else if (isCurrent && !skipped) {
    keyTone = 'yellow';
  }

  const checkButton = plated ? (
    <PlatedKey
      face={36}
      tone={keyTone}
      radius={theme.borderRadius.tag}
      accessibilityLabel={checkLabel}
      accessibilityState={{ disabled: busy, checked: done }}
      disabled={busy}
      onPress={onComplete}
      testID={`set-${set.id}-complete`}
      style={{ width: SET_TABLE_COLUMNS.check, alignItems: 'center', opacity: busy ? 0.5 : 1 }}
    >
      {(ink) => <MarkIcon size={theme.iconSize.md} strokeWidth={3} color={ink} />}
    </PlatedKey>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={checkLabel}
      accessibilityState={{ disabled: busy, checked: done }}
      disabled={busy}
      onPress={onComplete}
      testID={`set-${set.id}-complete`}
      className="items-center justify-center active:opacity-70"
      style={{ width: SET_TABLE_COLUMNS.check, height: ROW_HEIGHT }}
      hitSlop={{ right: 12 }}
    >
      <View
        className="items-center justify-center rounded-inner"
        style={{ width: CHECK_TILE, height: CHECK_TILE, backgroundColor: markFill }}
      >
        <MarkIcon size={theme.iconSize.sm} strokeWidth={2.5} color={markInk} />
      </View>
    </Pressable>
  );

  const legacyText = `${formatDisplayWeightKg(locale, units, set.weight)} ${weightUnit} × ${formatInteger(set.reps, { useGrouping: false })}`;

  const renderColumn = (column: Exclude<SetTableColumn, 'set'>): ReactNode => {
    if (column === 'previous') {
      return previousCell;
    }

    if (column === 'spacer') {
      return <View className="flex-1" />;
    }

    if (column === 'check') {
      return checkButton;
    }

    return input(column, fieldLabel(column), fieldWidth(column));
  };

  return (
    <View
      className={`px-3 ${done && !relief ? 'bg-accent-primary/10' : ''}`}
      style={done && relief ? { backgroundColor: relief.done.row } : undefined}
      testID={`set-${set.id}`}
    >
      <View className="flex-row items-center gap-1" style={{ minHeight: ROW_HEIGHT }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${setName}, ${t('workouts.addExercise.setType.label')}`}
          onPress={onSetType}
          className="items-center justify-center active:opacity-70"
          style={{ width: SET_TABLE_COLUMNS.set, minHeight: ROW_HEIGHT }}
          hitSlop={{ left: 12 }}
          testID={`set-${set.id}-details`}
        >
          <View className="flex-row items-center gap-0.5">
            <Text
              className="text-base font-semibold tabular-nums"
              style={[displayFont, { color: markColor }]}
            >
              {setLabel}
            </Text>
            {isRecord ? (
              <View
                accessible
                accessibilityLabel={t('workoutSession.record.cup')}
                testID={`set-${set.id}-record-cup`}
              >
                <Trophy size={13} color={theme.colors.accent.primary} />
              </View>
            ) : null}
          </View>
          {rirText ? (
            <Text className="text-xs font-semibold" style={{ color: softInk }}>
              {t('trainingFlow.rir', { value: rirText })}
            </Text>
          ) : null}
        </Pressable>
        {legacyPerformed ? (
          <>
            <View className="min-w-0 flex-1 justify-center">
              <Text
                className="text-center text-sm font-medium tabular-nums"
                style={{ color: softInk }}
              >
                {legacyText}
              </Text>
            </View>
            {checkButton}
          </>
        ) : (
          entryLineColumns(compact, fields)
            .filter((column) => column !== 'set')
            .map((column) => <Fragment key={column}>{renderColumn(column)}</Fragment>)
        )}
      </View>
      {compact ? <View className="flex-row items-center">{previousCell}</View> : null}
      {set.setNote ? (
        <Pressable accessibilityRole="button" onPress={onSetType} className="px-1 pb-2 pt-1">
          <Text className="text-sm" style={{ color: softInk }}>
            {set.setNote}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
