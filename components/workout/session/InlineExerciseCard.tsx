import { MoreVertical, Plus, Timer, TriangleAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { IconButton } from '@/components/theme/IconButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { QuietButton } from '@/components/theme/QuietButton';
import { TextButton } from '@/components/theme/TextButton';
import { useAdjustmentMessage } from '@/components/workout/useAdjustmentMessage';
import type { PreviousColumn, Units } from '@/constants/settings';
import type Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { setTrackingType } from '@/utils/exerciseTracking';
import { longPressHaptic } from '@/utils/feedbackHaptics';
import type { GuidanceState } from '@/utils/progressionProjection';
import { adjustedFields } from '@/utils/setAdjustment';
import { isPlated } from '@/utils/skin';
import { getWeightUnitI18nKey } from '@/utils/units';
import { isPlannedWorkoutSet } from '@/utils/workoutSetCompletion';

import { ExerciseThumbnail } from './ExerciseHeader';
import { InlineExerciseNotes, type SessionNote } from './ExerciseNotes';
import { InlineSetRow, SetTableHeader } from './InlineSetRow';
import { canRevertStartAdjustment, GUIDANCE_STATE_KEYS, type SessionBlock } from './sessionModel';
import type { SetDraftField } from './setDraft';

function TargetNotice({
  block,
  state,
  units,
  busy,
  onWhy,
  onRevert,
}: {
  block: SessionBlock;
  state: GuidanceState;
  units: Units;
  busy: boolean;
  onWhy: () => void;
  onRevert: () => void;
}) {
  const { t } = useTranslation();
  const message = useAdjustmentMessage(block.focus.adjustment, units);
  const changed = adjustedFields(block.focus.adjustment);
  const canRevert = canRevertStartAdjustment(block);
  const announces =
    isPlannedWorkoutSet(block.focus) && (changed.weight || changed.reps || canRevert);

  if (state !== 'attention' && !announces) {
    return null;
  }

  return (
    <View className="pb-1">
      {state === 'attention' ? (
        <TextButton
          label={t(GUIDANCE_STATE_KEYS.attention)}
          icon={TriangleAlert}
          onPress={onWhy}
          testID="guidance-why"
        />
      ) : null}
      {announces && message ? (
        <Text className="text-sm text-text-secondary" testID="set-adjustment-notice">
          {message}
        </Text>
      ) : null}
      {announces && canRevert ? (
        <TextButton
          label={t('workoutSession.adjustment.usePlan')}
          disabled={busy}
          onPress={onRevert}
          testID="set-adjustment-revert"
        />
      ) : null}
    </View>
  );
}

export function InlineExerciseCard({
  block,
  exercise,
  state,
  units,
  distanceUnits: distanceUnitsProp,
  previousColumn,
  currentSetId,
  drafts,
  valuesFor,
  notes,
  restSeconds,
  busy,
  problem,
  onWhy,
  onRevert,
  onMenu,
  onReorder,
  onNotes,
  onEditRest,
  onEdit,
  onComplete,
  onSetType,
  onRunTimer,
  onAddSet,
  recordSetIds,
}: {
  block: SessionBlock;
  exercise: Exercise;
  state: GuidanceState;
  units: Units;
  distanceUnits?: Units;
  previousColumn: PreviousColumn;
  currentSetId?: string;
  drafts: Record<string, Partial<SessionDraft>>;
  valuesFor: (setId: string) => SessionDraft;
  notes: SessionNote[];
  restSeconds: number;
  busy: boolean;
  problem?: { setId: string; field: SetDraftField } | null;
  onWhy: () => void;
  onRevert: () => void;
  onMenu: () => void;
  onReorder: () => void;
  onNotes: () => void;
  onEditRest?: () => void;
  onEdit: (setId: string, patch: Partial<SessionDraft>) => void;
  onComplete: (setId: string) => void;
  onSetType: (setId: string) => void;
  onRunTimer?: (setId: string) => void;
  onAddSet: () => void;
  recordSetIds?: ReadonlySet<string>;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const durationLabel = useDurationLabel();
  const plated = isPlated(theme.skin);
  const weightUnit = t(getWeightUnitI18nKey(units));
  const distanceUnits = distanceUnitsProp ?? units;
  const headerTrackingType = block.rows.some((row) => setTrackingType(row.set) !== null)
    ? exercise.trackingType
    : null;

  return (
    <SkinBox
      className={plated ? 'mx-3 py-3' : 'pb-1 pt-4'}
      testID={`exercise-card-${block.logExerciseId}`}
    >
      <View className="flex-row items-center gap-3 pl-4 pr-1">
        <Pressable
          className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70"
          accessibilityHint={t('reorderExercises.longPressHint')}
          onLongPress={() => {
            longPressHaptic();
            onReorder();
          }}
          testID={`exercise-header-${block.logExerciseId}`}
        >
          <ExerciseThumbnail exercise={exercise} size={44} round />
          <Text
            className="min-w-0 flex-1 text-base font-semibold text-text-primary"
            style={displayFont}
          >
            {exercise.name}
          </Text>
        </Pressable>
        <IconButton
          icon={MoreVertical}
          variant="ghost"
          size="lg"
          accessibilityLabel={t('trainingFlow.exerciseMenu.open', { name: exercise.name })}
          onPress={onMenu}
          testID="exercise-menu"
        />
      </View>

      <View className="px-4">
        <InlineExerciseNotes notes={notes} onPress={onNotes} />
        <View className="-mt-1">
          <TextButton
            icon={Timer}
            tone="muted"
            label={t('trainingFlow.restValue', { duration: durationLabel(restSeconds) })}
            disabled={busy || !onEditRest}
            onPress={onEditRest}
            testID="exercise-rest"
          />
        </View>
        <TargetNotice
          block={block}
          state={state}
          units={units}
          busy={busy}
          onWhy={onWhy}
          onRevert={onRevert}
        />
      </View>

      <SetTableHeader
        weightUnit={weightUnit}
        distanceUnits={distanceUnits}
        trackingType={headerTrackingType}
      />
      {block.rows.map((row) => (
        <InlineSetRow
          key={row.set.id}
          row={row}
          draft={drafts[row.set.id]}
          values={valuesFor(row.set.id)}
          units={units}
          distanceUnits={distanceUnits}
          weightUnit={weightUnit}
          previousColumn={previousColumn}
          isCurrent={row.set.id === currentSetId}
          busy={busy}
          isRecord={recordSetIds?.has(row.set.id) ?? false}
          invalidField={problem?.setId === row.set.id ? problem.field : null}
          onEdit={(draft) => onEdit(row.set.id, draft)}
          onComplete={() => onComplete(row.set.id)}
          onSetType={() => onSetType(row.set.id)}
          onRunTimer={onRunTimer ? () => onRunTimer(row.set.id) : undefined}
        />
      ))}

      <View className="px-4 pb-1 pt-2">
        {plated ? (
          <ListAddButton label={t('trainingFlow.addSet')} disabled={busy} onPress={onAddSet} />
        ) : (
          <QuietButton
            label={t('trainingFlow.addSet')}
            icon={Plus}
            fullWidth
            disabled={busy}
            onPress={onAddSet}
          />
        )}
      </View>
    </SkinBox>
  );
}
