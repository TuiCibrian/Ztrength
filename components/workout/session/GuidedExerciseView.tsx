import { LinearGradient } from 'expo-linear-gradient';
import {
  Calculator,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Minus,
  Plus,
  RotateCcw,
  Timer,
  Trophy,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ImageBackground, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { ListRow } from '@/components/theme/ListRow';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { TextButton } from '@/components/theme/TextButton';
import type { PreviousColumn, Units } from '@/constants/settings';
import type Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseImageSource } from '@/hooks/useExerciseImageSource';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import {
  distanceFieldScale,
  isLegacyTrackingSet,
  setTrackingType,
  type TrackingField,
  trackingFields,
  weightFieldKind,
} from '@/utils/exerciseTracking';
import type { GuidanceState } from '@/utils/progressionProjection';
import { adjustedFields } from '@/utils/setAdjustment';
import { previousForColumn } from '@/utils/setPrescription';
import { isPlated } from '@/utils/skin';
import { formatTrackingSetSummary, stepTrackingDurationText } from '@/utils/trackingFormat';
import { getDistanceUnitLabel, getShortDistanceUnitLabel } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import {
  isPerformedWorkoutSet,
  workoutSetBadgeKey,
  workoutSetTypeNameKey,
} from '@/utils/workoutSetCompletion';

import {
  ExerciseActionChips,
  type SessionExerciseAction,
  useExerciseCategory,
} from './ExerciseHeader';
import { ExerciseNotes, type SessionNote } from './ExerciseNotes';
import { GuidanceSummary } from './GuidanceSummary';
import { RirQuickPick } from './RirQuickPick';
import {
  blockNoticeAdjustment,
  canRevertStartAdjustment,
  type SessionBlock,
  type SessionSetRowModel,
} from './sessionModel';
import { draftFromPrevious, type SetDraftField, stepInput } from './setDraft';

const HERO_HEIGHT = 260;

const stepFractionDigits = (step: number) => {
  for (let digits = 0; digits <= 3; digits++) {
    if (Math.abs(Math.round(step * 10 ** digits) - step * 10 ** digits) < 1e-9) {
      return digits;
    }
  }

  return 3;
};

function StepperField({
  label,
  unit,
  value,
  step,
  locale,
  editable,
  adjusted,
  invalid,
  time,
  testID,
  onChange,
  onStep,
  onTimer,
  timerLabel,
}: {
  label: string;
  unit?: string;
  adjusted?: boolean;
  invalid?: boolean;
  time?: boolean;
  value: string;
  step: number;
  locale: string;
  editable: boolean;
  testID: string;
  onChange: (value: string) => void;
  onStep?: (direction: -1 | 1) => void;
  onTimer?: () => void;
  timerLabel?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const digits = stepFractionDigits(step);
  const wholeNumbers = Number.isInteger(step) && digits === 0;
  const button = (direction: -1 | 1) => (
    <IconButton
      icon={direction > 0 ? Plus : Minus}
      accessibilityLabel={`${label} ${direction > 0 ? '+' : '−'}`}
      size="lg"
      disabled={!editable}
      onPress={() =>
        onStep ? onStep(direction) : onChange(stepInput(value, direction * step, locale, digits))
      }
    />
  );
  return (
    <SkinBox className="flex-1 items-center gap-2 rounded-card border border-border-light bg-bg-card p-3">
      <View className="flex-row items-center gap-1">
        <Text className="text-xs font-semibold text-text-secondary">
          {label}
          {unit ? <Text className="font-medium normal-case">{` (${unit})`}</Text> : null}
        </Text>
        {adjusted ? (
          <Calculator size={theme.iconSize.xs} color={theme.colors.accent.primary} />
        ) : null}
      </View>
      <NumericTextField
        size="hero"
        accessibilityLabel={unit ? `${label} (${unit})` : label}
        accessibilityHint={adjusted ? t('trainingFlow.adjustedHint') : undefined}
        testID={testID}
        value={value}
        editable={editable}
        onChangeText={onChange}
        integer={time ? false : wholeNumbers}
        time={time}
        marked={!!adjusted}
        invalid={invalid}
      />
      <View className="flex-row gap-3">
        {button(-1)}
        {onTimer ? (
          <IconButton
            icon={Timer}
            accessibilityLabel={timerLabel ?? t('workTimer.start')}
            size="lg"
            disabled={!editable}
            onPress={onTimer}
          />
        ) : null}
        {button(1)}
      </View>
    </SkinBox>
  );
}

export function GuidedExerciseView({
  block,
  exercise,
  row,
  draft,
  values,
  state,
  units,
  distanceUnits: distanceUnitsProp,
  previousColumn,
  weightStep,
  exerciseIndex,
  exerciseCount,
  notes,
  warmup,
  busy,
  invalidField,
  nextLabel,
  onPreviousExercise,
  onNextExercise,
  onWhy,
  onRevert,
  onAction,
  onEdit,
  onDetails,
  onSetType,
  onRunTimer,
  onAddSet,
  isRecord = false,
}: {
  block: SessionBlock;
  exercise: Exercise;
  row: SessionSetRowModel;
  draft?: Partial<SessionDraft>;
  values: SessionDraft;
  state: GuidanceState;
  units: Units;
  distanceUnits?: Units;
  previousColumn: PreviousColumn;
  weightStep: number;
  exerciseIndex: number;
  exerciseCount: number;
  notes: SessionNote[];
  warmup: 'add' | 'remove' | null;
  busy: boolean;
  invalidField?: SetDraftField | null;
  nextLabel?: string;
  onPreviousExercise?: () => void;
  onNextExercise?: () => void;
  onWhy: () => void;
  onRevert: () => void;
  onAction: (action: SessionExerciseAction) => void;
  onEdit: (patch: Partial<SessionDraft>) => void;
  onDetails: () => void;
  onSetType: () => void;
  onRunTimer?: () => void;
  onAddSet: () => void;
  isRecord?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { locale, formatInteger } = useFormatAppNumber();
  const distanceUnits = distanceUnitsProp ?? units;
  const image = useExerciseImageSource(exercise.imageUrl);
  const category = useExerciseCategory(exercise);
  const { set, workingNumber, prescription } = row;
  const done = isPerformedWorkoutSet(set);
  const appAdjusted = adjustedFields(set.adjustment);
  const weightAdjusted = !done && draft?.weight === undefined && appAdjusted.weight;
  const repsAdjusted = !done && draft?.reps === undefined && appAdjusted.reps;
  const isLastWorkingSet = workingNumber != null && workingNumber === block.workingCount;
  const badgeKey = workoutSetBadgeKey(set.setType);
  const setBadgeLabel = badgeKey
    ? t(workoutSetTypeNameKey(set.setType))
    : t('workoutSession.setOf', {
        current: formatInteger(workingNumber ?? 0),
        total: formatInteger(block.workingCount),
      });
  const previous = previousForColumn(prescription, previousColumn);
  const weightUnit = t(getWeightUnitI18nKey(units));
  const trackingType = setTrackingType({
    trackingType: exercise.trackingType,
    completionStatus: set.completionStatus,
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
  });
  const fields = trackingFields(trackingType);
  const legacyPerformed = done && isLegacyTrackingSet(exercise.trackingType ?? null, set);
  const weightKind = weightFieldKind(trackingType);
  let weightDisplayUnit = weightUnit;
  if (weightKind === 'added') {
    weightDisplayUnit = t('workoutSession.addedWeightUnit', { unit: weightUnit });
  } else if (weightKind === 'assisted') {
    weightDisplayUnit = t('workoutSession.assistedWeightUnit', { unit: weightUnit });
  }

  const distanceUnit =
    distanceFieldScale(trackingType) === 'short'
      ? getShortDistanceUnitLabel(distanceUnits)
      : getDistanceUnitLabel(distanceUnits);
  const previousSummary = previous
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
    : null;
  const renderField = (field: TrackingField) => {
    if (field === 'weight') {
      return (
        <StepperField
          key="weight"
          label={t('workoutSession.weight')}
          unit={weightDisplayUnit}
          value={values.weight}
          step={weightStep}
          locale={locale}
          editable={!done}
          adjusted={weightAdjusted}
          invalid={invalidField === 'weight'}
          testID={`set-${set.id}-weight`}
          onChange={(weight) => onEdit({ weight })}
        />
      );
    }

    if (field === 'reps') {
      return (
        <StepperField
          key="reps"
          label={t('workoutSession.reps')}
          value={values.reps}
          step={1}
          locale={locale}
          editable={!done}
          adjusted={repsAdjusted}
          invalid={invalidField === 'reps'}
          testID={`set-${set.id}-reps`}
          onChange={(reps) => onEdit({ reps })}
        />
      );
    }

    if (field === 'duration') {
      return (
        <StepperField
          key="duration"
          label={t('workoutSession.time')}
          value={values.duration ?? ''}
          step={5}
          locale={locale}
          editable={!done}
          invalid={invalidField === 'duration'}
          time
          testID={`set-${set.id}-duration`}
          onChange={(duration) => onEdit({ duration })}
          onStep={(direction) =>
            onEdit({ duration: stepTrackingDurationText(values.duration, direction * 5) })
          }
          onTimer={onRunTimer && !done ? onRunTimer : undefined}
          timerLabel={t('workTimer.start')}
        />
      );
    }

    return (
      <StepperField
        key="distance"
        label={t('workoutSession.distance')}
        unit={distanceUnit}
        value={values.distance ?? ''}
        step={distanceFieldScale(trackingType) === 'short' ? 1 : 0.1}
        locale={locale}
        editable={!done}
        invalid={invalidField === 'distance'}
        testID={`set-${set.id}-distance`}
        onChange={(distance) => onEdit({ distance })}
      />
    );
  };

  return (
    <View testID={`guided-${block.logExerciseId}`}>
      <ImageBackground
        source={image}
        resizeMode="cover"
        style={{ height: HERO_HEIGHT, marginHorizontal: -16, justifyContent: 'flex-end' }}
      >
        <LinearGradient
          colors={[
            ...theme.colors.gradients.workoutSessionOverlay,
            theme.colors.background.primary,
          ]}
          locations={[0, 0.2, 0.5, 1]}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View className="gap-2 px-4 pb-2">
          <Text
            className="font-bold text-text-primary"
            style={[{ fontSize: theme.typography.fontSize['3xl'], lineHeight: 36 }, displayFont]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {exercise.name}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {plated ? (
              <SkinSurface
                tone="yellow"
                plate="sm"
                tier="slab"
                cutScale={0.45}
                faceStyle={{ paddingHorizontal: 12, paddingVertical: 6 }}
              >
                <View className="flex-row items-center gap-1">
                  <Text
                    className="text-sm font-semibold"
                    style={[displayFont, { color: skin.tones.yellow.ink }]}
                  >
                    {setBadgeLabel}
                  </Text>
                  {isRecord ? (
                    <View
                      accessible
                      accessibilityLabel={t('workoutSession.record.cup')}
                      testID={`set-${set.id}-record-cup`}
                    >
                      <Trophy size={15} color={skin.tones.yellow.ink} />
                    </View>
                  ) : null}
                </View>
              </SkinSurface>
            ) : (
              <View className="flex-row items-center gap-1 rounded-tag bg-accent-primary px-3.5 py-1.5">
                <Text className="text-sm font-semibold text-text-on-accent">{setBadgeLabel}</Text>
                {isRecord ? (
                  <View
                    accessible
                    accessibilityLabel={t('workoutSession.record.cup')}
                    testID={`set-${set.id}-record-cup`}
                  >
                    <Trophy size={15} color={theme.colors.text.onAccent} />
                  </View>
                ) : null}
              </View>
            )}
            {isLastWorkingSet ? (
              <Text className="text-sm font-semibold text-accent-primary">
                {t('workoutSession.lastSetForExercise')}
              </Text>
            ) : null}
            {category ? <Text className="text-sm text-text-secondary">{category}</Text> : null}
          </View>
        </View>
      </ImageBackground>

      <View className="gap-4 pt-3">
        {exerciseCount > 1 ? (
          <View className="flex-row items-center justify-between">
            <IconButton
              icon={ChevronLeft}
              accessibilityLabel={t('trainingFlow.previousExercise')}
              disabled={!onPreviousExercise}
              onPress={onPreviousExercise}
            />
            <Text className="text-sm font-semibold text-text-secondary">
              {t('trainingFlow.exerciseOf', {
                current: formatInteger(exerciseIndex + 1),
                total: formatInteger(exerciseCount),
              })}
            </Text>
            <IconButton
              icon={ChevronRight}
              accessibilityLabel={t('trainingFlow.nextExercise')}
              disabled={!onNextExercise}
              onPress={onNextExercise}
            />
          </View>
        ) : null}

        <ExerciseNotes notes={notes} onPress={() => onAction('notes')} />

        {previous && previousSummary ? (
          <TextButton
            label={t('trainingFlow.previousValue', { value: previousSummary })}
            accessibilityLabel={t('trainingFlow.usePrevious')}
            tone="muted"
            align="center"
            disabled={done}
            onPress={() =>
              onEdit(
                draftFromPrevious(values, previous, units, locale, trackingType, distanceUnits)
              )
            }
            testID={`set-${set.id}-previous`}
          />
        ) : (
          <Text className="text-center text-sm text-text-secondary">
            {t('trainingFlow.noHistory')}
          </Text>
        )}

        {legacyPerformed ? (
          <SkinBox className="items-center rounded-card border border-border-light bg-bg-card p-4">
            <Text className="text-center text-base font-semibold tabular-nums text-text-primary">
              {formatTrackingSetSummary(
                exercise.trackingType,
                {
                  weight: set.weight,
                  reps: set.reps,
                  durationS: set.durationS,
                  distanceM: set.distanceM,
                },
                {
                  units,
                  distanceUnits,
                  locale,
                  weightUnit,
                  repsLabel: t('workoutSession.repsShort'),
                }
              )}
            </Text>
          </SkinBox>
        ) : (
          <View className="flex-row gap-3">{fields.map(renderField)}</View>
        )}

        <RirQuickPick
          value={values.rir}
          disabled={done}
          onChange={(rir) => onEdit({ rir })}
          testID={`set-${set.id}-rir-quick`}
        />

        <GuidanceSummary
          state={state}
          rule={block.rule}
          adjustment={blockNoticeAdjustment(block)}
          units={units}
          onWhy={onWhy}
          canRevert={canRevertStartAdjustment(block)}
          onRevert={onRevert}
        />

        <ExerciseActionChips
          warmup={warmup}
          onAction={onAction}
          disabled={busy}
          canSwap={block.doneCount < block.rows.length}
        />

        <ListRow
          title={t('workouts.addExercise.setType.label')}
          value={t(workoutSetTypeNameKey(set.setType))}
          onPress={onSetType}
          testID={`set-${set.id}-type`}
        />

        <ListRow
          icon={Gauge}
          iconColor={theme.colors.text.secondary}
          title={t('trainingFlow.details')}
          onPress={onDetails}
          value={
            values.rir?.trim()
              ? t('trainingFlow.rir', { value: values.rir })
              : t('trainingFlow.unrated')
          }
        />

        {set.setNote ? <Text className="text-sm text-text-secondary">{set.setNote}</Text> : null}

        <ListAddButton label={t('trainingFlow.addSet')} disabled={busy} onPress={onAddSet} />

        {nextLabel ? (
          <Text className="text-center text-sm text-text-tertiary">
            {t('trainingFlow.upNext', { next: nextLabel })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function GuidedCompleteButton({
  setId,
  done,
  busy,
  onPress,
}: {
  setId: string;
  done: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return done ? (
    <Button
      label={t('trainingFlow.reopen')}
      icon={RotateCcw}
      variant="outline"
      platedTone="orange"
      stickerTone="cyan"
      size="lg"
      width="full"
      disabled={busy}
      onPress={onPress}
    />
  ) : (
    <View testID={`set-${setId}-complete`}>
      <Button
        label={t('trainingFlow.complete')}
        icon={CheckCircle}
        variant="gradientCta"
        size="lg"
        width="full"
        disabled={busy}
        onPress={onPress}
      />
    </View>
  );
}
