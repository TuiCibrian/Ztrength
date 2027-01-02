import { CheckCircle, Flag, Plus } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Text, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { QuietButton } from '@/components/theme/QuietButton';
import { useSnackbar } from '@/context/SnackbarContext';
import type Exercise from '@/database/models/Exercise';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useActiveGym } from '@/hooks/useActiveGym';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { RestBarState } from '@/hooks/useRestBarState';
import { useSessionRecords } from '@/hooks/useSessionRecords';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { useWorkoutSessionController } from '@/hooks/useWorkoutSessionController';
import { useWorkTimer } from '@/hooks/useWorkTimer';
import { setTrackingType } from '@/utils/exerciseTracking';
import { formatDisplayVolumeKg } from '@/utils/formatDisplayWeight';
import { isBarLoadedEquipment } from '@/utils/gym';
import { weightInputStep } from '@/utils/loadIncrement';
import { resolveRestSeconds } from '@/utils/restTimer';
import { isPlated } from '@/utils/skin';
import { parseTrackingDurationClock } from '@/utils/trackingFormat';
import { getWeightUnitI18nKey } from '@/utils/units';
import { warmupOfferFor, type WarmupSetPrescription } from '@/utils/warmupSets';
import {
  isPerformedWorkoutSet,
  isResolvedWorkoutSet,
  isSkippedWorkoutSet,
  workoutSetBadgeKey,
  type WorkoutSetType,
  workoutSetTypeNameKey,
} from '@/utils/workoutSetCompletion';
import {
  getFirstUnloggedInEffectiveOrder,
  getNextSetInEffectiveOrder,
} from '@/utils/workoutSupersetOrder';

import type { SessionExerciseAction } from './session/ExerciseHeader';
import { type ExerciseMenuAction, ExerciseMenuSheet } from './session/ExerciseMenuSheet';
import type { SessionNote } from './session/ExerciseNotes';
import { FirstSessionTip } from './session/FirstSessionTip';
import { GuidedCompleteButton, GuidedExerciseView } from './session/GuidedExerciseView';
import { InlineExerciseCard } from './session/InlineExerciseCard';
import { RecordNotice } from './session/RecordNotice';
import { RestDurationSheet } from './session/RestDurationSheet';
import { RestTimerBar } from './session/RestTimerBar';
import {
  blockRest,
  buildSessionBlocks,
  canRevertStartAdjustment,
  guidanceStateFor,
  type SessionBlock,
  type SessionSetRowModel,
  sessionTotals,
  workTimerRestSuppressed,
} from './session/sessionModel';
import { SessionVoiceRow } from './session/SessionVoiceRow';
import { SetDetailsSheet } from './session/SetDetailsSheet';
import {
  draftFromSet,
  linkEffortPatch,
  reconcileDistanceDraft,
  reconcileWeightDraft,
  type SetDraftField,
  setDraftProblem,
  stampWeightPatch,
  valuesFromDraft,
} from './session/setDraft';
import { SetTypeSheet } from './session/SetTypeSheet';
import { WorkoutVoiceControl } from './session/WorkoutVoiceControl';
import { WorkTimerBar } from './session/WorkTimerBar';

const INVALID_FIELD_KEYS = {
  weight: 'trainingFlow.invalidWeight',
  reps: 'trainingFlow.invalidReps',
  duration: 'trainingFlow.invalidDuration',
  distance: 'trainingFlow.invalidDistance',
  rir: 'trainingFlow.invalidRir',
  rpe: 'trainingFlow.invalidRpe',
  partials: 'trainingFlow.invalidPartials',
} as const satisfies Record<SetDraftField, string>;

type Controller = ReturnType<typeof useWorkoutSessionController>;

const SESSION_MAX_WIDTH = 720;

export type TrainingViewAction = 'guidance' | 'plates' | SessionExerciseAction;

export function WorkoutTrainingView({
  sets,
  exercises,
  controller,
  selectedLogExerciseId,
  onSelect,
  onAction,
  onWarmups,
  onAddSet,
  onRemoveSet,
  onSetSetType,
  onSaveSetNote,
  onAddExercise,
  onFinish,
  onOptions,
  onDiscard,
  onReorder,
  onRemoveExercise,
  onSetRest,
  restBar,
  onVoiceTranscript,
  sessionFrameHeight = 0,
  bodyWeightKg = 0,
  paused = false,
  pausedAt,
  workoutLogId,
  workoutStartedAt,
  controls,
  children,
}: {
  sets: EnrichedWorkoutLogSet[];
  exercises: Exercise[];
  controller: Controller;
  selectedLogExerciseId?: string;
  onSelect: (id: string) => void;
  onAction: (logExerciseId: string, action: TrainingViewAction) => void;
  onWarmups: (logExerciseId: string, warmups: readonly WarmupSetPrescription[] | 'remove') => void;
  onAddSet: (logExerciseId: string) => void;
  onRemoveSet: (setId: string) => void;
  onSetSetType: (setId: string, setType: WorkoutSetType) => void;
  onSaveSetNote: (setId: string, note: string) => Promise<void>;
  onAddExercise: () => void;
  onFinish: () => void;
  onOptions: () => void;
  onDiscard: () => void;
  onReorder: () => void;
  onRemoveExercise: (logExerciseId: string) => void;
  onSetRest: (logExerciseId: string, seconds: number) => Promise<boolean>;
  restBar: RestBarState;
  onVoiceTranscript?: (text: string) => boolean | Promise<boolean>;
  sessionFrameHeight?: number;
  bodyWeightKg?: number;
  paused?: boolean;
  pausedAt?: number | null;
  workoutLogId?: string;
  workoutStartedAt?: number | null;
  controls?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const { locale, formatInteger } = useFormatAppNumber();
  const { showSnackbar } = useSnackbar();
  const {
    units: accountUnits,
    autoStartRestTimer,
    previousColumn,
    restTimerHaptics,
    restHapticStrength,
    recordNotices,
    recordSound,
  } = useSettings();
  const { gym } = useActiveGym();
  const { user } = useUser();
  const { unitsFor, get, countBothExerciseIds } = useExerciseUserSettings();
  const [menuBlockId, setMenuBlockId] = useState<string | null>(null);
  const [restBlockId, setRestBlockId] = useState<string | null>(null);
  const [typeSetId, setTypeSetId] = useState<string | null>(null);
  const [detailsSetId, setDetailsSetId] = useState<string | null>(null);
  const [removeSetId, setRemoveSetId] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ setId: string; field: SetDraftField } | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const [viewHeight, setViewHeight] = useState(0);
  const [bottomBarsHeight, setBottomBarsHeight] = useState(0);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const cardPositions = useRef(new Map<string, number>());
  const leadHeight = useRef(0);
  const scrolledBlock = useRef<string | undefined>(undefined);
  const timedSetId = useRef<string | null>(null);

  const blocks = useMemo(() => buildSessionBlocks(sets), [sets]);
  const exerciseById = useMemo(() => new Map(exercises.map((ex) => [ex.id, ex])), [exercises]);
  const sessionRecords = useSessionRecords({
    workoutLogId,
    workoutStartedAt,
    sets,
    exercises,
    bodyWeightKg,
    countBothExerciseIds,
    noticesEnabled: recordNotices,
    soundEnabled: recordSound,
  });
  const recordSetIds = useMemo(
    () => new Set(sessionRecords.recordMap.keys()),
    [sessionRecords.recordMap]
  );
  const next = getFirstUnloggedInEffectiveOrder(sets);
  const allResolved = sets.length > 0 && sets.every(isResolvedWorkoutSet);
  const currentBlock =
    blocks.find((block) => block.logExerciseId === selectedLogExerciseId) ??
    blocks.find((block) => block.logExerciseId === next?.logExerciseId) ??
    blocks[0];

  const workTimer = useWorkTimer({
    hapticsEnabled: restTimerHaptics,
    hapticStrength: restHapticStrength,
    paused,
    pausedAt,
    workoutLogId,
    onFinish: () => {
      if (
        !autoStartRestTimer ||
        controller.restSeconds > 0 ||
        workTimerRestSuppressed(sets, currentBlock, timedSetId.current)
      ) {
        return false;
      }

      void controller.startRest(
        resolveRestSeconds(currentBlock?.focus.restTimeAfter, controller.defaultRest)
      );
      return true;
    },
  });

  const editDraft = (setId: string, patch: Partial<SessionDraft>) => {
    const set = sets.find((row) => row.id === setId);
    const linked = linkEffortPatch(patch, locale);
    if (problem?.setId === setId && patch[problem.field] !== undefined) {
      setProblem(null);
    }

    controller.edit(
      setId,
      set ? stampWeightPatch(linked, unitsFor(set.exerciseId), locale, accountUnits) : linked
    );
  };

  const valuesFor = (setId: string) => {
    const set = sets.find((row) => row.id === setId)!;
    const units = unitsFor(set.exerciseId);
    const draft = controller.drafts[setId];
    const trackingType = setTrackingType(set);
    return {
      ...draftFromSet(set, units, locale, accountUnits),
      ...draft,
      ...reconcileWeightDraft(draft, units, locale),
      ...reconcileDistanceDraft(draft, accountUnits, locale, trackingType),
    };
  };

  const runSetTimer = (setId: string) => {
    const draft = valuesFor(setId);
    const seconds = parseTrackingDurationClock(draft.duration);
    if (seconds == null || seconds <= 0) {
      setProblem({ setId, field: 'duration' });
      showSnackbar('error', t(INVALID_FIELD_KEYS.duration));
      return;
    }

    timedSetId.current = setId;
    workTimer.start(seconds);
  };

  const complete = (setId: string) => {
    const set = sets.find((row) => row.id === setId);
    if (!set) {
      return;
    }

    if (isSkippedWorkoutSet(set)) {
      void controller.unskip(setId);
      return;
    }

    const reopening = isPerformedWorkoutSet(set);
    const trackingType = setTrackingType(set);
    const invalid = reopening ? null : setDraftProblem(valuesFor(setId), locale, trackingType);
    if (invalid) {
      setProblem({ setId, field: invalid });
      showSnackbar('error', t(INVALID_FIELD_KEYS[invalid]));
      if (invalid === 'rir' || invalid === 'rpe' || invalid === 'partials') {
        setDetailsSetId(setId);
      }

      return;
    }

    const typedDraft = controller.drafts[setId];
    const loggedValues = valuesFromDraft(
      valuesFor(setId),
      unitsFor(set.exerciseId),
      locale,
      typedDraft?.weight !== undefined ||
        typedDraft?.reps !== undefined ||
        typedDraft?.duration !== undefined ||
        typedDraft?.distance !== undefined,
      trackingType,
      accountUnits
    );
    const restAlreadyStarted = workTimer.consumeRestHandoff(controller.restSeconds > 0);
    void controller
      .complete(setId, loggedValues, restAlreadyStarted ? { autoRest: false } : undefined)
      .then((completed) => {
        if (!completed) {
          return;
        }

        if (!reopening) {
          const record = sessionRecords.evaluateCompletedSet(setId, loggedValues);
          if (record) {
            sessionRecords.showNotice(record);
          }

          return;
        }

        showSnackbar('success', t('trainingFlow.setReopened'), {
          action: t('trainingFlow.undo'),
          duration: 5000,
          onAction: () =>
            void controller
              .complete(setId, { ...loggedValues, manual: true }, { autoRest: false })
              .then((restored) => {
                if (!restored) {
                  return;
                }

                const record = sessionRecords.evaluateCompletedSet(setId, loggedValues);
                if (record) {
                  sessionRecords.showNotice(record);
                }
              }),
        });
      });
  };

  const skip = (setId: string) => {
    void controller.skip(setId).then((skipped) => {
      if (!skipped) {
        return;
      }

      showSnackbar('success', t('trainingFlow.setSkipped'), {
        action: t('trainingFlow.undo'),
        duration: 5000,
        onAction: () => void controller.unskip(setId),
      });
    });
  };

  const warmupOfferForBlock = (block: SessionBlock) =>
    warmupOfferFor({
      exerciseSets: block.rows.map((row) => row.set),
      currentSet: block.focus,
      workingKg: block.focus.weight,
      gym,
      equipmentType: exerciseById.get(block.exerciseId)?.equipmentType,
      units: unitsFor(block.exerciseId),
    });
  const warmupFor = (block: SessionBlock): 'add' | 'remove' | null => {
    const offer = warmupOfferForBlock(block);
    if (offer.toAdd.length) {
      return 'add';
    }

    return offer.canRemove ? 'remove' : null;
  };

  const action = (block: SessionBlock, kind: SessionExerciseAction) => {
    if (kind === 'warmup') {
      const offer = warmupOfferForBlock(block);
      onWarmups(block.logExerciseId, offer.toAdd.length ? offer.toAdd : 'remove');
      return;
    }

    onAction(block.logExerciseId, kind);
  };

  const notesFor = (block: SessionBlock) => {
    const notes: SessionNote[] = [];
    const pinned = get(block.exerciseId).note;
    if (pinned) {
      notes.push({ kind: 'pinned', text: pinned });
    }

    if (block.focus.notes) {
      notes.push({ kind: 'session', text: block.focus.notes });
    }

    return notes;
  };

  const currentBlockId = currentBlock?.logExerciseId;
  const inline = controller.view === 'inline';
  useEffect(() => {
    if (!inline || allResolved || !currentBlockId) {
      return;
    }

    const alreadyThere = scrolledBlock.current === currentBlockId;
    scrolledBlock.current = currentBlockId;
    const y = cardPositions.current.get(currentBlockId);
    if (y != null && (!alreadyThere || selectedLogExerciseId)) {
      scroll.current?.scrollTo({ y: Math.max(0, leadHeight.current + y), animated: true });
    }
  }, [inline, allResolved, currentBlockId, selectedLogExerciseId]);

  const { workingSets, volumeKg } = sessionTotals(sets, {
    bodyWeightKg,
    countBothExerciseIds,
  });
  let summaryText: string | null = null;
  if (allResolved && workingSets > 0) {
    summaryText =
      volumeKg > 0
        ? t('trainingFlow.allDoneSummary', {
            sets: formatInteger(workingSets),
            volume: formatDisplayVolumeKg(locale, accountUnits, volumeKg),
            unit: t(getWeightUnitI18nKey(accountUnits)),
          })
        : t('trainingFlow.allDoneSets', { sets: formatInteger(workingSets) });
  }

  const finish = (
    <Button
      label={t('trainingFlow.finish')}
      icon={CheckCircle}
      onPress={onFinish}
      disabled={controller.busy}
      variant={allResolved ? 'gradientCta' : 'outline'}
      platedTone={allResolved ? undefined : 'lilac'}
      stickerTone={allResolved ? undefined : 'primary'}
      size="lg"
      width="full"
    />
  );
  const lastSet = allResolved
    ? sets.reduce((last, set) => ((set.setOrder ?? 0) > (last.setOrder ?? 0) ? set : last))
    : undefined;
  const lastBlock = blocks.find((block) => block.logExerciseId === lastSet?.logExerciseId);
  const lastExercise = lastBlock ? exerciseById.get(lastBlock.exerciseId) : undefined;
  const showsGuidedSummary = !inline && allResolved && !selectedLogExerciseId;
  const inlineActions = (
    <View className="gap-3 px-4 pt-6">
      <Button
        label={t('trainingFlow.addExercise')}
        icon={Plus}
        size="md"
        width="full"
        onPress={onAddExercise}
      />
      <View className="flex-row flex-wrap gap-3">
        <View className="grow basis-[100px]">
          <QuietButton label={t('trainingFlow.options')} fullWidth onPress={onOptions} />
        </View>
        <View className="grow basis-[190px]">
          <QuietButton
            label={t('trainingFlow.discard')}
            tone="danger"
            fullWidth
            disabled={controller.busy}
            onPress={onDiscard}
          />
        </View>
      </View>
    </View>
  );
  const guidedActions = (
    <View className="gap-3 pt-2">
      {allResolved ? (
        <SkinBox
          tone="success"
          className="items-center gap-1 rounded-card bg-accent-primary/10 p-4"
        >
          <Flag size={theme.iconSize.lg} color={successInk ?? theme.colors.accent.primary} />
          <Text className="text-lg font-semibold text-text-primary">
            {t('trainingFlow.allDone')}
          </Text>
          {summaryText ? (
            <Text className="text-center text-base font-semibold text-accent-primary">
              {summaryText}
            </Text>
          ) : null}
          <Text className="text-center text-sm text-text-secondary">
            {t('trainingFlow.allDoneHint')}
          </Text>
        </SkinBox>
      ) : null}
      {showsGuidedSummary && lastBlock && lastExercise ? (
        <ListAddButton
          label={t('trainingFlow.addSetTo', { name: lastExercise.name })}
          disabled={controller.busy}
          onPress={() => onAddSet(lastBlock.logExerciseId)}
        />
      ) : null}
      {allResolved ? (
        <ListAddButton label={t('trainingFlow.addExercise')} onPress={onAddExercise} />
      ) : null}
      {allResolved ? null : finish}
    </View>
  );

  let body: ReactNode;
  let pinnedAction: ReactNode = null;
  if (!inline && currentBlock) {
    const exercise = exerciseById.get(currentBlock.exerciseId);
    const row =
      currentBlock.rows.find((candidate) => candidate.set.id === currentBlock.focus.id) ??
      currentBlock.rows[0];
    const index = blocks.indexOf(currentBlock);
    const upcoming = getNextSetInEffectiveOrder(sets, row.set.setOrder ?? 0);
    const upcomingBlock = upcoming
      ? blocks.find((block) => block.logExerciseId === upcoming.logExerciseId)
      : undefined;
    const upcomingRow = upcomingBlock?.rows.find((candidate) => candidate.set.id === upcoming?.id);
    const labelForRow = (rowModel: SessionSetRowModel) => {
      if (workoutSetBadgeKey(rowModel.set.setType) || rowModel.workingNumber == null) {
        return t(workoutSetTypeNameKey(rowModel.set.setType));
      }

      return t('trainingFlow.setLabel', {
        number: formatInteger(rowModel.workingNumber),
      });
    };

    const units = unitsFor(currentBlock.exerciseId);
    body =
      exercise && !showsGuidedSummary ? (
        <GuidedExerciseView
          block={currentBlock}
          exercise={exercise}
          row={row}
          draft={controller.drafts[row.set.id]}
          values={valuesFor(row.set.id)}
          state={guidanceStateFor(currentBlock, { equipmentType: exercise.equipmentType, gym })}
          units={units}
          distanceUnits={accountUnits}
          previousColumn={previousColumn}
          weightStep={weightInputStep(exercise.equipmentType, gym, units)}
          exerciseIndex={index}
          exerciseCount={blocks.length}
          notes={notesFor(currentBlock)}
          warmup={warmupFor(currentBlock)}
          busy={controller.busy}
          nextLabel={
            upcoming && upcomingRow && upcoming.id !== row.set.id
              ? t('common.joinDot', {
                  first: exerciseById.get(upcoming.exerciseId)?.name ?? '',
                  second: labelForRow(upcomingRow),
                })
              : undefined
          }
          onPreviousExercise={
            index > 0 ? () => onSelect(blocks[index - 1].logExerciseId) : undefined
          }
          onNextExercise={
            index < blocks.length - 1 ? () => onSelect(blocks[index + 1].logExerciseId) : undefined
          }
          onWhy={() => onAction(currentBlock.logExerciseId, 'guidance')}
          onRevert={() => void controller.revert(currentBlock.logExerciseId)}
          onAction={(kind) => action(currentBlock, kind)}
          invalidField={problem?.setId === row.set.id ? problem.field : null}
          onEdit={(draft) => editDraft(row.set.id, draft)}
          onDetails={() => setDetailsSetId(row.set.id)}
          onSetType={() => setTypeSetId(row.set.id)}
          onRunTimer={() => runSetTimer(row.set.id)}
          onAddSet={() => onAddSet(currentBlock.logExerciseId)}
          isRecord={sessionRecords.recordMap.has(row.set.id)}
        />
      ) : null;
    pinnedAction = body ? (
      <GuidedCompleteButton
        setId={row.set.id}
        done={isPerformedWorkoutSet(row.set)}
        busy={controller.busy}
        onPress={() => complete(row.set.id)}
      />
    ) : null;
  } else {
    body = (
      <View className={isPlated(theme.skin) ? 'gap-4' : 'gap-2'}>
        {blocks.map((block) => {
          const exercise = exerciseById.get(block.exerciseId);
          if (!exercise) {
            return null;
          }

          return (
            <View
              key={block.logExerciseId}
              onLayout={(event) =>
                cardPositions.current.set(block.logExerciseId, event.nativeEvent.layout.y)
              }
            >
              <InlineExerciseCard
                block={block}
                exercise={exercise}
                state={guidanceStateFor(block, { equipmentType: exercise.equipmentType, gym })}
                units={unitsFor(block.exerciseId)}
                distanceUnits={accountUnits}
                previousColumn={previousColumn}
                currentSetId={next?.id}
                drafts={controller.drafts}
                valuesFor={valuesFor}
                notes={notesFor(block)}
                restSeconds={resolveRestSeconds(
                  blockRest(block).restTimeAfter,
                  controller.defaultRest
                )}
                busy={controller.busy}
                onWhy={() => onAction(block.logExerciseId, 'guidance')}
                onRevert={() => void controller.revert(block.logExerciseId)}
                onMenu={() => setMenuBlockId(block.logExerciseId)}
                onReorder={onReorder}
                onNotes={() => onAction(block.logExerciseId, 'notes')}
                onEditRest={
                  blockRest(block).editable ? () => setRestBlockId(block.logExerciseId) : undefined
                }
                onEdit={editDraft}
                problem={problem}
                onComplete={complete}
                onSetType={setTypeSetId}
                onRunTimer={runSetTimer}
                onAddSet={() => onAddSet(block.logExerciseId)}
                recordSetIds={recordSetIds}
              />
            </View>
          );
        })}
      </View>
    );
  }

  const menuBlock = blocks.find((block) => block.logExerciseId === menuBlockId);
  const menuExercise = menuBlock ? exerciseById.get(menuBlock.exerciseId) : undefined;
  const restBlock = blocks.find((block) => block.logExerciseId === restBlockId);
  const menuAction = (block: SessionBlock, kind: ExerciseMenuAction) => {
    setMenuBlockId(null);
    if (kind === 'revert') {
      void controller.revert(block.logExerciseId);
    } else if (kind === 'reorder') {
      onReorder();
    } else if (kind === 'remove') {
      onRemoveExercise(block.logExerciseId);
    } else if (kind === 'guidance' || kind === 'plates') {
      onAction(block.logExerciseId, kind);
    } else {
      action(block, kind);
    }
  };

  const detailsSet = detailsSetId ? sets.find((set) => set.id === detailsSetId) : undefined;
  const detailsRow = detailsSet
    ? blocks
        .find((block) => block.logExerciseId === detailsSet.logExerciseId)
        ?.rows.find((row) => row.set.id === detailsSet.id)
    : undefined;
  const typeSet = typeSetId ? sets.find((set) => set.id === typeSetId) : undefined;
  const typeBlock = typeSet
    ? blocks.find((block) => block.logExerciseId === typeSet.logExerciseId)
    : undefined;
  const typeRow = typeBlock?.rows.find((row) => row.set.id === typeSet?.id);
  const typeNormalMark =
    typeBlock && typeSet
      ? formatInteger(
          typeBlock.rows
            .slice(
              0,
              Math.max(
                0,
                typeBlock.rows.findIndex((row) => row.set.id === typeSet.id)
              )
            )
            .filter((row) => row.workingNumber != null).length + 1,
          { useGrouping: false }
        )
      : '1';
  const removingSet = removeSetId ? sets.find((set) => set.id === removeSetId) : undefined;
  const setTitle = (set: EnrichedWorkoutLogSet, row: SessionSetRowModel) => {
    if (workoutSetBadgeKey(set.setType) || row.workingNumber == null) {
      return t(workoutSetTypeNameKey(set.setType));
    }

    return t('trainingFlow.setLabel', { number: formatInteger(row.workingNumber) });
  };

  const requestRemoveSet = (set: EnrichedWorkoutLogSet) => {
    if (isPerformedWorkoutSet(set)) {
      setRemoveSetId(set.id);
      return;
    }

    onRemoveSet(set.id);
  };

  const overlayFrameHeight = sessionFrameHeight > 0 ? sessionFrameHeight : viewHeight;
  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setViewHeight((current) => (current === nextHeight ? current : nextHeight));
  };

  const handleBottomBarsLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setBottomBarsHeight((current) => (current === nextHeight ? current : nextHeight));
  };

  const voiceControl = onVoiceTranscript ? (
    <WorkoutVoiceControl
      compact={Boolean(pinnedAction) || allResolved}
      onTranscript={onVoiceTranscript}
      frameHeight={overlayFrameHeight}
      belowHeight={bottomBarsHeight}
      onListeningChange={setVoiceListening}
      disabled={controller.busy}
    />
  ) : null;

  let pinnedFooter: ReactNode = null;
  if (pinnedAction || (allResolved && !inline)) {
    pinnedFooter = (
      <SessionVoiceRow handedness={user?.handedness} voice={voiceControl}>
        {pinnedAction}
        {allResolved ? finish : null}
      </SessionVoiceRow>
    );
  } else if (voiceControl) {
    pinnedFooter = <SessionVoiceRow handedness={user?.handedness} voice={voiceControl} />;
  }

  const noticeSet = sessionRecords.notice
    ? sets.find((set) => set.id === sessionRecords.notice?.setId)
    : undefined;
  const noticeExercise = noticeSet ? exerciseById.get(noticeSet.exerciseId) : undefined;
  const noticeRecord = sessionRecords.notice;
  return (
    <View
      className="flex-1"
      onLayout={handleContainerLayout}
      style={voiceListening ? { zIndex: 20, elevation: 20 } : undefined}
    >
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: inline ? 0 : 16,
          paddingBottom: 32,
          width: '100%',
          maxWidth: SESSION_MAX_WIDTH,
          alignSelf: 'center',
        }}
      >
        <View
          onLayout={(event) => {
            leadHeight.current = event.nativeEvent.layout.height;
          }}
          className={inline ? 'px-4' : 'gap-3 pt-3'}
        >
          <FirstSessionTip view={controller.view} />
          {controls}
        </View>
        {body}
        {inline ? inlineActions : guidedActions}
        {inline ? <View className="px-4 pt-6">{children}</View> : null}
      </KeyboardAwareScrollView>
      {noticeRecord && noticeExercise ? (
        <RecordNotice
          key={noticeRecord.setId}
          record={noticeRecord}
          exerciseName={noticeExercise.name ?? ''}
          units={unitsFor(noticeExercise.id)}
          distanceUnits={accountUnits}
        />
      ) : null}
      {pinnedFooter ? (
        <View
          className="gap-2 bg-bg-primary px-4 pb-2 pt-2"
          style={voiceListening ? { zIndex: 20, elevation: 20 } : undefined}
        >
          {pinnedFooter}
        </View>
      ) : null}
      <View onLayout={handleBottomBarsLayout}>
        {workTimer.mode === 'closed' ? null : (
          <WorkTimerBar
            mode={workTimer.mode}
            seconds={workTimer.seconds}
            remaining={workTimer.remaining}
            onAdjust={workTimer.adjust}
            onStart={() => {
              timedSetId.current = null;
              workTimer.start();
            }}
            onStop={workTimer.stop}
            onClose={workTimer.close}
          />
        )}
        <RestTimerBar
          restId={controller.restId}
          visible={restBar.visible}
          condensed={inline}
          onOpenWorkTimer={
            workTimer.mode === 'closed'
              ? () => {
                  restBar.resetIdle();
                  workTimer.open();
                }
              : undefined
          }
          remaining={controller.restSeconds}
          total={controller.restTotal}
          defaultRest={controller.defaultRest}
          expanded={restBar.expanded}
          onToggleExpanded={restBar.toggleExpanded}
          onStart={() => {
            restBar.resetIdle();
            void controller.startRest(
              resolveRestSeconds(currentBlock?.focus.restTimeAfter, controller.defaultRest)
            );
          }}
          onStop={() => void controller.stopRest()}
          onAdjust={(delta) => void controller.adjustRest(delta)}
        />
      </View>
      {menuBlock && menuExercise ? (
        <ExerciseMenuSheet
          name={menuExercise.name ?? ''}
          warmup={warmupFor(menuBlock)}
          canSwap={menuBlock.doneCount < menuBlock.rows.length}
          canRevert={canRevertStartAdjustment(menuBlock)}
          hasPlates={isBarLoadedEquipment(menuExercise.equipmentType)}
          onAction={(kind) => menuAction(menuBlock, kind)}
          onClose={() => setMenuBlockId(null)}
        />
      ) : null}
      {restBlock ? (
        <RestDurationSheet
          key={restBlock.logExerciseId}
          initialSeconds={resolveRestSeconds(
            blockRest(restBlock).restTimeAfter,
            controller.defaultRest
          )}
          onSave={(seconds) => onSetRest(restBlock.logExerciseId, seconds)}
          onClose={() => setRestBlockId(null)}
        />
      ) : null}
      {typeSet && typeRow ? (
        <SetTypeSheet
          key={typeSet.id}
          title={setTitle(typeSet, typeRow)}
          normalMark={typeNormalMark}
          current={typeSet.setType}
          busy={controller.busy}
          onSelect={(type) => onSetSetType(typeSet.id, type)}
          onDetails={() => setDetailsSetId(typeSet.id)}
          onRemove={
            typeBlock && typeBlock.rows.length > 1 ? () => requestRemoveSet(typeSet) : undefined
          }
          onClose={() => setTypeSetId(null)}
        />
      ) : null}
      {detailsSet && detailsRow ? (
        <SetDetailsSheet
          key={detailsSet.id}
          initialSetNote={detailsSet.setNote ?? ''}
          onSaveNote={(note) => onSaveSetNote(detailsSet.id, note)}
          title={setTitle(detailsSet, detailsRow)}
          draft={valuesFor(detailsSet.id)}
          locale={locale}
          editable={detailsSet.completionStatus !== 'performed'}
          canSkip={detailsSet.completionStatus === 'planned'}
          busy={controller.busy}
          onChange={(draft) => editDraft(detailsSet.id, draft)}
          onSkip={() => {
            setDetailsSetId(null);
            skip(detailsSet.id);
          }}
          onClose={() => setDetailsSetId(null)}
        />
      ) : null}
      {removingSet ? (
        <ConfirmationModal
          visible
          onClose={() => setRemoveSetId(null)}
          onConfirm={() => onRemoveSet(removingSet.id)}
          title={t('trainingFlow.removeSetTitle')}
          message={t('trainingFlow.removeSetMessage')}
          confirmLabel={t('trainingFlow.removeSet')}
          variant="destructive"
        />
      ) : null}
    </View>
  );
}
