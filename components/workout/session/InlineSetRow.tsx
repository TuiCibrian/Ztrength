import { Check, SkipForward } from 'lucide-react-native';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { PlatedKey } from '@/components/skin/PlatedKey';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { Units } from '@/constants/settings';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { adjustedFields } from '@/utils/setAdjustment';
import { isPlated, isRelief } from '@/utils/skin';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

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

function useCompactSetTable() {
  const { width, fontScale } = useWindowDimensions();
  return isCompactSetTable(width, fontScale);
}

export function SetTableHeader({ weightUnit }: { weightUnit: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { locale } = useFormatAppNumber();
  const compact = useCompactSetTable();
  const heading = (text: string, width?: number) => (
    <Text
      className={`text-center text-xs font-semibold text-text-tertiary ${width ? '' : 'min-w-0 flex-1'}`}
      style={width ? { width } : undefined}
      numberOfLines={1}
    >
      {text.toLocaleUpperCase(locale)}
    </Text>
  );
  const cells: Record<SetTableColumn, ReactNode> = {
    set: heading(t('trainingFlow.columns.set'), SET_TABLE_COLUMNS.set),
    previous: heading(t('trainingFlow.columns.previous')),
    spacer: <View className="flex-1" />,
    weight: heading(weightUnit, SET_TABLE_COLUMNS.weight),
    reps: heading(t('trainingFlow.columns.reps'), SET_TABLE_COLUMNS.reps),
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
      {entryLineColumns(compact).map((column) => (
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
  weightUnit,
  isCurrent,
  busy,
  invalidField,
  onEdit,
  onComplete,
  onDetails,
}: {
  row: SessionSetRowModel;
  draft?: Partial<SessionDraft>;
  values: SessionDraft;
  units: Units;
  weightUnit: string;
  isCurrent: boolean;
  busy: boolean;
  invalidField?: SetDraftField | null;
  onEdit: (patch: Partial<SessionDraft>) => void;
  onComplete: () => void;
  onDetails: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const relief = isRelief(skin) ? skin.relief : null;
  const { locale, formatInteger } = useFormatAppNumber();
  const compact = useCompactSetTable();
  const { set, workingNumber, prescription } = row;
  const done = isPerformedWorkoutSet(set);
  const skipped = set.completionStatus === 'skipped';
  const appAdjusted = adjustedFields(set.adjustment);
  const editable = !done && !skipped;
  const marked = (field: 'weight' | 'reps') =>
    !done && draft?.[field] === undefined && appAdjusted[field];
  const previous = prescription?.previous;
  let checkLabel = t('trainingFlow.complete');
  if (done) {
    checkLabel = t('trainingFlow.reopen');
  } else if (skipped) {
    checkLabel = t('trainingFlow.unskip');
  }

  const setLabel =
    workingNumber == null
      ? t('trainingFlow.warmupShort')
      : formatInteger(workingNumber, { useGrouping: false });
  const setName =
    workingNumber == null
      ? t('workoutSession.warmup.badge')
      : t('trainingFlow.setLabel', { number: formatInteger(workingNumber) });

  const softInk = done && relief ? relief.done.soft : theme.colors.text.tertiary;

  const boxed = plated ? !done : false;
  const input = (field: 'weight' | 'reps', label: string, width: number) => (
    <NumericTextField
      size="cell"
      width={width}
      accessibilityLabel={`${setName}, ${label}`}
      accessibilityHint={marked(field) ? t('trainingFlow.adjustedHint') : undefined}
      testID={`set-${set.id}-${field}`}
      value={skipped ? '' : (values[field] ?? '')}
      placeholder={skipped ? '–' : undefined}
      editable={editable}
      onChangeText={(text) => onEdit({ [field]: text })}
      integer={field === 'reps'}
      marked={marked(field)}
      invalid={invalidField === field}
      surface={boxed}
    />
  );

  const previousText = previous
    ? `${formatDisplayWeightKg(locale, units, previous.weightKg)} ${weightUnit} × ${formatInteger(previous.reps, { useGrouping: false })}`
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
        onPress={() => onEdit(draftFromPrevious(values, previous, units, locale))}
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

  const entryCells: Record<Exclude<SetTableColumn, 'set'>, ReactNode> = {
    previous: previousCell,
    spacer: <View className="flex-1" />,
    weight: input('weight', t('workoutSession.weight'), SET_TABLE_COLUMNS.weight),
    reps: input('reps', t('workoutSession.reps'), SET_TABLE_COLUMNS.reps),
    check: checkButton,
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
          accessibilityLabel={`${setName}, ${t('trainingFlow.details')}`}
          onPress={onDetails}
          className="items-center justify-center active:opacity-70"
          style={{ width: SET_TABLE_COLUMNS.set, minHeight: ROW_HEIGHT }}
          hitSlop={{ left: 12 }}
          testID={`set-${set.id}-details`}
        >
          <Text
            className={`text-base font-semibold tabular-nums ${workingNumber == null ? 'text-status-warning' : 'text-text-primary'}`}
            style={displayFont}
          >
            {setLabel}
          </Text>
          {values.rir?.trim() ? (
            <Text className="text-xs font-semibold" style={{ color: softInk }}>
              {t('trainingFlow.rir', { value: values.rir })}
            </Text>
          ) : null}
        </Pressable>
        {entryLineColumns(compact)
          .filter((column) => column !== 'set')
          .map((column) => (
            <Fragment key={column}>{entryCells[column]}</Fragment>
          ))}
      </View>
      {compact ? <View className="flex-row items-center">{previousCell}</View> : null}
      {set.setNote ? (
        <Pressable accessibilityRole="button" onPress={onDetails} className="px-1 pb-2 pt-1">
          <Text className="text-sm" style={{ color: softInk }}>
            {set.setNote}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
