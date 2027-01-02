import { format } from 'date-fns';
import { randomUUID } from 'expo-crypto';
import { usePreventRemove, useRouter } from 'expo-router';
import { Clock, Dumbbell, History, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AddExercisesModal } from '@/components/modals/AddExercisesModal';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import EditPastWorkoutDataModal from '@/components/modals/EditPastWorkoutDataModal';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { FormFooter } from '@/components/theme/FormFooter';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { navigateBack } from '@/components/theme/screenHeaderForm';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import {
  PastWorkoutSaveError,
  PastWorkoutService,
  type PastWorkoutTimingCheck,
} from '@/database/services/PastWorkoutService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import {
  buildPastWorkoutWindow,
  defaultPastWorkoutTiming,
  draftSetToEditorSet,
  editorSetToDraftSet,
  PAST_WORKOUT_FALLBACK_START_MINUTES,
  type PastWorkoutDraft,
  pastWorkoutDraftIsSaveable,
  type PastWorkoutDraftSet,
  type PastWorkoutEditorSet,
  pastWorkoutExerciseHasValidSets,
  usualStartMinutesFromTimestamp,
} from '@/utils/pastWorkout';
import { trainingRules } from '@/utils/rules/training';
import { shownVolumeKg, type ShownVolumeSet } from '@/utils/trainingStats/volume';
import { getWeightUnitI18nKey } from '@/utils/units';

import { PastWorkoutPickerModal } from './PastWorkoutPickerModal';

type Step = 'setup' | 'sets';

type Panel =
  | { kind: 'routine' }
  | { kind: 'repeat' }
  | { kind: 'time' }
  | { kind: 'addExercises' }
  | { kind: 'editExercise'; exerciseKey: string }
  | null;

type PastWorkoutFlowProps = {
  day: Date;
};

function clampDuration(value: number): number {
  const max = trainingRules.pastWorkout.maxDurationHours * 60;
  if (!Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.min(max, Math.round(value)));
}

export function PastWorkoutFlow({ day }: PastWorkoutFlowProps) {
  const { t } = useTranslation();
  const { formatInteger, locale } = useFormatAppNumber();
  const dateFnsLocale = useDateFnsLocale();
  const { units } = useSettings();
  const { unitsFor, countBothExerciseIds } = useExerciseUserSettings();
  const theme = useTheme();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

  const [step, setStep] = useState<Step>('setup');
  const dayIso = useMemo(() => formatLocalCalendarDayIso(day), [day]);
  const [timingOverride, setTimingOverride] = useKeyedState<{
    startMinutes: number;
    durationMinutes: number;
  } | null>(() => null, [dayIso]);
  const usualStart = useKeyedAsync(
    'past-workout-usual-start',
    async () => {
      const last = await PastWorkoutService.listRepeatCandidates(1);
      return usualStartMinutesFromTimestamp(last?.[0]?.startedAt ?? null);
    },
    PAST_WORKOUT_FALLBACK_START_MINUTES,
    { scope: 'PastWorkoutFlow.usualStart' }
  );
  const defaultTiming = useMemo(
    () =>
      defaultPastWorkoutTiming({
        day,
        now: new Date(),
        usualStartMinutes: usualStart.value,
        defaultDurationMinutes: trainingRules.pastWorkout.defaultDurationMinutes,
      }),
    [day, usualStart.value]
  );
  const timingValues = timingOverride ?? defaultTiming;
  const [draft, setDraft] = useState<PastWorkoutDraft>(() => ({
    source: 'scratch',
    workoutName: t('freeTraining.workoutName'),
    type: 'free',
    exercises: [],
  }));
  const [panel, setPanel] = useState<Panel>(null);
  const [dirty, setDirty] = useState(false);
  const [isLoadingDraft, setIsLoadingDraft] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [allowLeave, setAllowLeave] = useState(false);
  const pendingRepeat = useRef<(() => void) | null>(null);
  const navigateAfterSave = useRef(false);

  const markDirty = useCallback(() => setDirty(true), []);

  const timingKey = useMemo(
    () => ({
      dayIso,
      startMinutes: timingValues.startMinutes,
      durationMinutes: timingValues.durationMinutes,
    }),
    [dayIso, timingValues.startMinutes, timingValues.durationMinutes]
  );
  const timing = useKeyedAsync(
    timingKey,
    async (input) =>
      PastWorkoutService.checkTiming({
        day,
        startMinutes: input.startMinutes,
        durationMinutes: input.durationMinutes,
      }),
    null as PastWorkoutTimingCheck | null,
    { scope: 'PastWorkoutFlow.timing' }
  );
  const bodyWeight = useKeyedAsync(
    'past-workout-body-weight',
    () => UserMetricService.getUserBodyWeightKgForVolume(),
    0,
    { scope: 'PastWorkoutFlow.bodyWeight' }
  );

  const window = useMemo(
    () => buildPastWorkoutWindow(day, timingValues.startMinutes, timingValues.durationMinutes),
    [day, timingValues.startMinutes, timingValues.durationMinutes]
  );
  const isFuture = !window || timing.value?.future === true;
  const overlapsActive = timing.value?.overlapsActive ?? false;
  const overlappingWorkouts = timing.value?.overlappingWorkouts ?? [];
  const timingUnavailable = timing.isLoading || timing.failed;
  const canContinue =
    !!window && !isFuture && !overlapsActive && !timingUnavailable && !isLoadingDraft;

  usePreventRemove(dirty && !allowLeave, ({ repeat }) => {
    pendingRepeat.current = repeat;
    setPanel(null);
    setLeaveConfirm(true);
  });

  useEffect(() => {
    if (!allowLeave) {
      return;
    }

    const repeat = pendingRepeat.current;
    pendingRepeat.current = null;
    if (repeat) {
      repeat();
      return;
    }

    if (navigateAfterSave.current) {
      navigateAfterSave.current = false;
      navigateBack(router, '/app/workout/calendar');
    }
  }, [allowLeave, router]);

  const formatTime = (minutes: number) =>
    format(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60), 'p', {
      locale: dateFnsLocale,
    });

  const formatDurationLabel = (minutes: number) => {
    const total = Math.max(0, Math.round(minutes));
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (hours > 0 && mins > 0) {
      return t('cardio.durationHoursMinutes', {
        hours: formatInteger(hours),
        minutes: formatInteger(mins),
      });
    }

    if (hours > 0) {
      return t('cardio.durationHours', { hours: formatInteger(hours) });
    }

    return t('cardio.durationMinutes', { minutes: formatInteger(mins) });
  };

  const setStartMinutes = (startMinutes: number) => {
    setTimingOverride((current) => ({ ...(current ?? defaultTiming), startMinutes }));
    markDirty();
  };

  const setDurationMinutes = (value: number) => {
    setTimingOverride((current) => ({
      ...(current ?? defaultTiming),
      durationMinutes: clampDuration(value),
    }));
    markDirty();
  };

  const loadDraft = async (load: () => Promise<PastWorkoutDraft>) => {
    if (isLoadingDraft) {
      return;
    }

    setIsLoadingDraft(true);
    try {
      const next = await load();
      setDraft(next);
      markDirty();
    } catch (error) {
      handleError(error, 'PastWorkoutFlow.loadDraft', {
        snackbarMessage: t('pastWorkout.loadError'),
      });
    } finally {
      setIsLoadingDraft(false);
    }
  };

  const chooseScratch = () => {
    setDraft({
      source: 'scratch',
      workoutName: t('freeTraining.workoutName'),
      type: 'free',
      exercises: [],
    });
    markDirty();
  };

  const chooseRoutine = (templateId: string) =>
    loadDraft(() => PastWorkoutService.buildDraftFromTemplate(templateId));

  const chooseWorkout = (workoutId: string) =>
    loadDraft(() => PastWorkoutService.buildDraftFromWorkout(workoutId));

  const handleAddExercises = async (exerciseIds: string[]) => {
    const drafts = await PastWorkoutService.buildExerciseDrafts(exerciseIds);
    if (drafts.length === 0) {
      return;
    }

    setDraft((current) => ({
      ...current,
      exercises: [...current.exercises, ...drafts],
    }));
    markDirty();
  };

  const editingExercise =
    panel?.kind === 'editExercise'
      ? (draft.exercises.find((exercise) => exercise.key === panel.exerciseKey) ?? null)
      : null;
  const editorInitialSets = useMemo<PastWorkoutEditorSet[]>(
    () =>
      editingExercise
        ? editingExercise.sets.map((set) =>
            draftSetToEditorSet(
              set,
              editingExercise.trackingType,
              unitsFor(editingExercise.exerciseId),
              units,
              locale
            )
          )
        : [],
    [editingExercise, unitsFor, units, locale]
  );

  const volumeSets = useMemo<ShownVolumeSet[]>(
    () =>
      draft.exercises.flatMap((exercise) =>
        exercise.sets.map((set: PastWorkoutDraftSet) => ({
          exerciseId: exercise.exerciseId,
          equipmentType: exercise.equipmentType ?? null,
          trackingType: exercise.trackingType,
          weight: set.weightKg,
          reps: set.reps,
          durationS: set.durationS ?? null,
          distanceM: set.distanceM ?? null,
          repsInReserve: set.repsInReserve,
          setType: set.setType,
          completionStatus: 'performed' as const,
        }))
      ),
    [draft.exercises]
  );
  const displayedVolume = shownVolumeKg(volumeSets, {
    bodyWeightKg: bodyWeight.value,
    countBothExerciseIds,
  });

  const hasUsedExercises = draft.exercises.some((exercise) => exercise.sets.length > 0);
  const hasInvalidSets = draft.exercises.some(
    (exercise) => exercise.sets.length > 0 && !pastWorkoutExerciseHasValidSets(exercise)
  );
  const canSave =
    pastWorkoutDraftIsSaveable(draft.exercises) &&
    !isSaving &&
    !isFuture &&
    !overlapsActive &&
    !timing.isLoading;

  const saveErrorMessage = (error: unknown): string => {
    if (error instanceof PastWorkoutSaveError) {
      switch (error.code) {
        case 'future':
          return t('pastWorkout.futureError');
        case 'overlaps-active':
          return t('pastWorkout.overlapsActive');
        case 'no-sets':
          return t('pastWorkout.noSetsError');
        case 'invalid-set':
        case 'missing-exercise':
          return t('pastWorkout.invalidSetsError');
        case 'invalid-duration':
          return t('pastWorkout.invalidDuration');
      }
    }

    return t('pastWorkout.saveFailed');
  };

  const handleContinue = () => {
    if (!canContinue) {
      return;
    }

    setSaveError(null);
    setStep('sets');
  };

  const handleSave = async () => {
    if (!canSave || isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      await PastWorkoutService.savePastWorkout({
        day,
        startMinutes: timingValues.startMinutes,
        durationMinutes: timingValues.durationMinutes,
        workoutName: draft.workoutName,
        templateId: draft.templateId,
        type: draft.type,
        icon: draft.icon,
        exercises: draft.exercises
          .filter((exercise) => exercise.sets.length > 0)
          .map((exercise) => ({
            exerciseId: exercise.exerciseId,
            notes: exercise.notes,
            groupId: exercise.groupId,
            templateExerciseId: exercise.templateExerciseId,
            sets: exercise.sets.map((set) => ({
              weightKg: set.weightKg,
              reps: set.reps,
              partials: set.partials,
              restTimeAfter: set.restTimeAfter,
              repsInReserve: set.repsInReserve,
              rirRecorded: set.rirRecorded,
              durationS: set.durationS,
              distanceM: set.distanceM,
              setType: set.setType,
              setNote: set.setNote,
            })),
          })),
      });
      showSnackbar('success', t('pastWorkout.saved'));
      navigateAfterSave.current = true;
      setAllowLeave(true);
    } catch (error) {
      handleError(error, 'PastWorkoutFlow.save', { showSnackbar: false });
      setSaveError(saveErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const cancelLeave = () => {
    pendingRepeat.current = null;
    setLeaveConfirm(false);
  };

  const confirmLeave = () => {
    setLeaveConfirm(false);
    setAllowLeave(true);
  };

  const renderPanel = () => {
    if (leaveConfirm) {
      return <DiscardChangesModal visible onClose={cancelLeave} onConfirm={confirmLeave} />;
    }

    if (!panel) {
      return null;
    }

    if (panel.kind === 'routine' || panel.kind === 'repeat') {
      return (
        <PastWorkoutPickerModal
          visible
          mode={panel.kind === 'routine' ? 'routine' : 'workout'}
          onClose={() => setPanel(null)}
          onSelectTemplate={(templateId) => {
            setPanel(null);
            void chooseRoutine(templateId);
          }}
          onSelectWorkout={(workoutId) => {
            setPanel(null);
            void chooseWorkout(workoutId);
          }}
        />
      );
    }

    if (panel.kind === 'time') {
      return (
        <TimePickerModal
          visible
          title={t('pastWorkout.started')}
          selectedTime={
            new Date(
              2000,
              0,
              1,
              Math.floor(timingValues.startMinutes / 60),
              timingValues.startMinutes % 60
            )
          }
          onClose={() => setPanel(null)}
          onTimeSelect={(time) => {
            setStartMinutes(time.getHours() * 60 + time.getMinutes());
            setPanel(null);
          }}
        />
      );
    }

    if (panel.kind === 'addExercises') {
      return (
        <AddExercisesModal
          visible
          onClose={() => setPanel(null)}
          addedExerciseIds={draft.exercises.map((exercise) => exercise.exerciseId)}
          onAdd={handleAddExercises}
        />
      );
    }

    if (panel.kind === 'editExercise') {
      const exercise = editingExercise;
      if (!exercise) {
        return null;
      }

      return (
        <EditPastWorkoutDataModal
          visible
          workoutId={exercise.exerciseId}
          exerciseId={exercise.exerciseId}
          units={unitsFor(exercise.exerciseId)}
          distanceUnits={units}
          trackingType={exercise.trackingType}
          initialSets={editorInitialSets}
          onClose={() => setPanel(null)}
          onSave={async (updatedSets) => {
            const exerciseUnits = unitsFor(exercise.exerciseId);
            const nextSets = updatedSets.map((item) => ({
              ...editorSetToDraftSet(item, exercise.trackingType, exerciseUnits, units, locale),
              key: randomUUID(),
            }));
            setDraft((current) => ({
              ...current,
              exercises:
                nextSets.length === 0
                  ? current.exercises.filter((item) => item.key !== exercise.key)
                  : current.exercises.map((item) =>
                      item.key === exercise.key ? { ...item, sets: nextSets } : item
                    ),
            }));
            markDirty();
          }}
        />
      );
    }

    return null;
  };

  const renderSetup = () => (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      <View className="gap-5 px-4 py-4">
        <View className="gap-2">
          <ListGroup heading={t('pastWorkout.whatDidYouDo')} testID="past-workout-source">
            <ListRow
              variant="grouped"
              title={t('pastWorkout.withRoutine')}
              subtitle={
                draft.source === 'routine' ? draft.workoutName : t('pastWorkout.withRoutineHint')
              }
              icon={Dumbbell}
              disabled={isLoadingDraft}
              onPress={() => setPanel({ kind: 'routine' })}
              testID="past-workout-with-routine"
            />
            <ListRow
              variant="grouped"
              title={t('pastWorkout.repeatWorkout')}
              subtitle={
                draft.source === 'workout' ? draft.workoutName : t('pastWorkout.repeatWorkoutHint')
              }
              icon={History}
              disabled={isLoadingDraft}
              onPress={() => setPanel({ kind: 'repeat' })}
              testID="past-workout-repeat"
            />
            <ListRow
              variant="grouped"
              title={t('pastWorkout.fromScratch')}
              subtitle={t('pastWorkout.fromScratchHint')}
              icon={Plus}
              disabled={isLoadingDraft}
              onPress={chooseScratch}
              testID="past-workout-scratch"
            />
          </ListGroup>
          {isLoadingDraft ? (
            <Text className="text-xs text-text-secondary">{t('common.loading')}</Text>
          ) : null}
        </View>

        <ListGroup heading={t('pastWorkout.when')} testID="past-workout-when">
          <ListRow
            variant="grouped"
            title={t('pastWorkout.started')}
            icon={Clock}
            value={formatTime(timingValues.startMinutes)}
            onPress={() => setPanel({ kind: 'time' })}
            testID="past-workout-started"
          />
          <StepperInlineInput
            embedded
            label={t('pastWorkout.duration')}
            subtitle={formatDurationLabel(timingValues.durationMinutes)}
            value={timingValues.durationMinutes}
            unit={t('common.min')}
            step={trainingRules.pastWorkout.durationStepMinutes}
            maxFractionDigits={0}
            onChangeValue={setDurationMinutes}
            onIncrement={() =>
              setDurationMinutes(
                timingValues.durationMinutes + trainingRules.pastWorkout.durationStepMinutes
              )
            }
            onDecrement={() =>
              setDurationMinutes(
                timingValues.durationMinutes - trainingRules.pastWorkout.durationStepMinutes
              )
            }
          />
        </ListGroup>

        {isFuture ? (
          <Text
            className="text-sm"
            style={{ color: theme.colors.status.error }}
            testID="past-workout-future-error"
          >
            {t('pastWorkout.futureError')}
          </Text>
        ) : null}
        {overlapsActive ? (
          <Text
            className="text-sm"
            style={{ color: theme.colors.status.error }}
            testID="past-workout-active-error"
          >
            {t('pastWorkout.overlapsActive')}
          </Text>
        ) : null}
        {overlappingWorkouts.length > 0 ? (
          <Text
            className="text-sm"
            style={{ color: theme.colors.status.warning }}
            testID="past-workout-overlap-warning"
          >
            {t('pastWorkout.overlapWarning')}
          </Text>
        ) : null}
        {timing.failed ? (
          <View className="gap-2">
            <Text className="text-sm" style={{ color: theme.colors.status.error }}>
              {t('pastWorkout.loadError')}
            </Text>
            <TextButton
              label={t('common.tryAgain')}
              onPress={() => {
                void timing.reload();
              }}
            />
          </View>
        ) : null}

        <Text className="text-xs text-text-tertiary">{t('pastWorkout.note')}</Text>
      </View>
    </ScrollView>
  );

  let sourceLabel = t('pastWorkout.fromScratch');
  if (draft.source === 'routine') {
    sourceLabel = t('pastWorkout.withRoutine');
  } else if (draft.source === 'workout') {
    sourceLabel = t('pastWorkout.repeatWorkout');
  }

  const renderSets = () => (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
      <View className="gap-4 px-4 py-4">
        <GenericCard variant="flat">
          <View className="gap-3 p-4">
            <View className="gap-1">
              <Text className="text-base font-semibold text-text-primary">{draft.workoutName}</Text>
              <Text className="text-xs text-text-secondary">{sourceLabel}</Text>
            </View>
            <Text className="text-sm text-text-secondary">
              {`${formatTime(timingValues.startMinutes)} · ${formatDurationLabel(timingValues.durationMinutes)}`}
            </Text>
            {displayedVolume > 0 ? (
              <Text className="text-sm font-semibold text-text-primary">
                {t('pastWorkout.volumeValue', {
                  value: `${formatDisplayVolumeKg(locale, units, displayedVolume)} ${t(getWeightUnitI18nKey(units))}`,
                })}
              </Text>
            ) : null}
            <TextButton
              label={t('pastWorkout.changeWhen')}
              onPress={() => setStep('setup')}
              testID="past-workout-change-when"
            />
          </View>
        </GenericCard>

        <View className="gap-2">
          {draft.exercises.length === 0 ? (
            <>
              <SectionLabel>{t('pastWorkout.exercises')}</SectionLabel>
              <EmptyStateCard
                icon={Dumbbell}
                title={t('pastWorkout.noExercises')}
                description={t('pastWorkout.noExercisesDescription')}
                buttonLabel={t('pastWorkout.addExercise')}
                onButtonPress={() => setPanel({ kind: 'addExercises' })}
              />
            </>
          ) : (
            <ListGroup heading={t('pastWorkout.exercises')}>
              {draft.exercises.map((exercise) => (
                <ListRow
                  key={exercise.key}
                  variant="grouped"
                  title={exercise.name}
                  subtitle={
                    exercise.sets.length > 0
                      ? t('workoutDetail.setsLogged', { count: exercise.sets.length })
                      : t('pastWorkout.noSets')
                  }
                  icon={Dumbbell}
                  onPress={() => setPanel({ kind: 'editExercise', exerciseKey: exercise.key })}
                  testID={`past-workout-exercise-${exercise.exerciseId}`}
                />
              ))}
            </ListGroup>
          )}
        </View>

        {draft.exercises.length > 0 ? (
          <ListAddButton
            label={t('pastWorkout.addExercise')}
            onPress={() => setPanel({ kind: 'addExercises' })}
            testID="past-workout-add-exercise"
          />
        ) : null}

        {hasUsedExercises && hasInvalidSets ? (
          <Text className="text-sm" style={{ color: theme.colors.status.error }}>
            {t('pastWorkout.invalidSetsError')}
          </Text>
        ) : null}
        {!hasUsedExercises ? (
          <Text className="text-xs text-text-tertiary">{t('pastWorkout.noSetsError')}</Text>
        ) : null}
        {overlappingWorkouts.length > 0 ? (
          <Text
            className="text-sm"
            style={{ color: theme.colors.status.warning }}
            testID="past-workout-overlap-warning-sets"
          >
            {t('pastWorkout.overlapWarning')}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );

  return (
    <View className="flex-1">
      {step === 'setup' ? renderSetup() : renderSets()}
      <View className="border-t border-border-light bg-bg-primary px-4 py-3">
        {saveError ? (
          <Text
            className="mb-2 text-sm"
            style={{ color: theme.colors.status.error }}
            testID="past-workout-error"
          >
            {saveError}
          </Text>
        ) : null}
        {step === 'setup' ? (
          <FormFooter
            label={t('pastWorkout.continue')}
            onPress={handleContinue}
            disabled={!canContinue}
            loading={false}
            testID="past-workout-continue"
          />
        ) : (
          <FormFooter
            label={t('pastWorkout.save')}
            onPress={() => {
              void handleSave();
            }}
            loading={isSaving}
            disabled={!canSave}
            testID="past-workout-save"
          />
        )}
      </View>
      {renderPanel()}
    </View>
  );
}
