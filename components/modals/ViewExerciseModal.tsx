import { Q } from '@nozbe/watermelondb';
import { Copy, Pencil, Share2, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { ExerciseHistoryTab } from '@/components/exercise/ExerciseHistoryTab';
import { ExerciseInstructionsTab } from '@/components/exercise/ExerciseInstructionsTab';
import { ExerciseSummaryTab } from '@/components/exercise/ExerciseSummaryTab';
import {
  ExerciseTabEmpty,
  ExerciseTabError,
  ExerciseTabLoading,
} from '@/components/exercise/ExerciseTabState';
import { useExerciseStats } from '@/components/exercise/useExerciseStats';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { useAppLock } from '@/context/AppLockContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { database } from '@/database';
import type ExerciseModel from '@/database/models/Exercise';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useStrengthLevels } from '@/hooks/useStrengthLevels';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import { isStrengthGraded } from '@/utils/strengthGradedLifts';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { GenericEditModal } from './GenericEditModal';
import {
  getEditFields,
  getExerciseTypeChangeConfirmation,
} from './GenericEditModal/entityEditConfig';
import type { EditFormValues } from './GenericEditModal/types';
import { useEditRecord } from './GenericEditModal/useEditRecord';
import PastWorkoutDetailModal from './PastWorkoutDetailModal';

export type ViewExerciseModalProps = {
  visible: boolean;
  onClose: () => void;
  exerciseId?: string | null;
  exercise?: ExerciseModel | null;
  onExerciseDeleted?: () => void;
  onExerciseUpdated?: () => void;
  onExerciseDuplicated?: () => void;
};

type ExerciseTab = 'summary' | 'history' | 'instructions';

export default function ViewExerciseModal({
  visible,
  onClose,
  exerciseId,
  exercise: exerciseProp,
  onExerciseDeleted,
  onExerciseUpdated,
  onExerciseDuplicated,
}: ViewExerciseModalProps) {
  const nested = useCloseAfterNestedModals(onClose);
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { shareText } = useNativeShareText();
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [fetchedExercise, setExercise] = useState<ExerciseModel | null>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dependencyWarning, setDependencyWarning] = useState<string | null>(null);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editRecordId, setEditRecordId] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useKeyedState<ExerciseTab | null>(
    () => null,
    [visible, exerciseId ?? exerciseProp?.id ?? null]
  );
  const [openedWorkoutId, setOpenedWorkoutId] = useKeyedState<string | null>(
    () => null,
    [visible, exerciseId ?? exerciseProp?.id ?? null]
  );

  const resolvedId = exerciseId ?? exerciseProp?.id ?? null;
  const [isFetchingExercise, setIsLoadingData] = useKeyedState<boolean>(
    (previous) => (previous === undefined || visible ? true : previous.value),
    [visible, resolvedId, exerciseProp]
  );
  const exercise = resolvedId ? fetchedExercise : (exerciseProp ?? null);
  const isLoadingData = resolvedId ? isFetchingExercise : false;
  const { isLocked } = useAppLock();
  const workoutLocked = isLocked('workout');
  const strengthIds = resolvedId && isStrengthGraded(resolvedId) ? [resolvedId] : [];
  const { grades: strengthGrades } = useStrengthLevels(strengthIds, {
    enabled: visible && !workoutLocked,
  });
  const strengthGrade = resolvedId ? strengthGrades.get(resolvedId) : undefined;
  const stats = useExerciseStats(exercise, visible && !!exercise && !workoutLocked);

  const {
    initialValues: editInitialValues,
    isLoading: isLoadingEdit,
    error: editError,
    save: saveEdit,
  } = useEditRecord('exercise', editRecordId, editModalVisible);
  const editFields = getEditFields('exercise', undefined, {
    exerciseSource: exercise?.source,
  });

  useEffect(() => {
    if (!visible || !resolvedId) {
      return;
    }

    let cancelled = false;
    ExerciseService.getExerciseById(resolvedId)
      .then((fetched) => {
        if (!cancelled) {
          setExercise(fetched ?? exerciseProp ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExercise(exerciseProp ?? null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingData(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, resolvedId, exerciseProp, setIsLoadingData]);

  const checkExerciseDependencies = async (id: string): Promise<string | null> => {
    try {
      const templateExercises = await database
        .get<WorkoutTemplateExercise>('workout_template_exercises')
        .query(Q.where('exercise_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const templateExerciseIds = templateExercises.map((te) => te.id);
      const templateSets =
        templateExerciseIds.length > 0
          ? await database
              .get('workout_template_sets')
              .query(
                Q.where('template_exercise_id', Q.oneOf(templateExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];
      const logExercises = await database
        .get('workout_log_exercises')
        .query(Q.where('exercise_id', id), Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const logExerciseIds = logExercises.map((le) => le.id);
      const logSets =
        logExerciseIds.length > 0
          ? await database
              .get('workout_log_sets')
              .query(
                Q.where('log_exercise_id', Q.oneOf(logExerciseIds)),
                Q.where('deleted_at', Q.eq(null))
              )
              .fetch()
          : [];

      if (templateSets.length > 0 || logSets.length > 0) {
        const parts = [];
        if (templateSets.length > 0) {
          parts.push(
            t('exercises.manageExerciseData.usedInTemplates', { count: templateSets.length })
          );
        }

        if (logSets.length > 0) {
          parts.push(t('exercises.manageExerciseData.usedInLogs', { count: logSets.length }));
        }

        return parts.join('. ');
      }
    } catch {}

    return null;
  };

  const handleEdit = () => {
    setIsMenuVisible(false);
    if (exercise?.id) {
      setEditRecordId(exercise.id);
      setEditModalVisible(true);
    }
  };

  const handleCloseEditModal = () => {
    setEditModalVisible(false);
    setEditRecordId(null);
  };

  const handleSaveEdit = async (values: EditFormValues) => {
    await saveEdit(values);
    if (exercise?.id) {
      const updated = await ExerciseService.getExerciseById(exercise.id);
      setExercise(updated ?? exercise);
    }

    onExerciseUpdated?.();
  };

  const confirmEditSave = (values: EditFormValues, initialValues: EditFormValues) =>
    exercise?.id && exercise.source !== 'app'
      ? getExerciseTypeChangeConfirmation(exercise.id, values, initialValues)
      : Promise.resolve(null);

  const handleShare = () => {
    setIsMenuVisible(false);
    const name = exercise?.name ?? '';
    const muscleGroup = exercise?.muscleGroup ?? '';
    const equipment = exercise?.equipmentType ?? '';
    const parts = [name, muscleGroup, equipment].filter(Boolean);
    const message = parts.length
      ? parts.reduce((first, second) => t('common.joinDot', { first, second }))
      : '';
    shareText(message, { title: name }).catch(() => {});
  };

  const handleDuplicate = async () => {
    setIsMenuVisible(false);
    if (!exercise?.id) {
      return;
    }

    try {
      await ExerciseService.duplicateExercise(exercise.id);
      showSnackbar('success', t('exercises.viewExercise.duplicateSuccess'));
      onExerciseDuplicated?.();
    } catch {
      showSnackbar('error', t('common.duplicateFailed'));
    }
  };

  const handleDeletePress = () => {
    setIsMenuVisible(false);
    if (!exercise?.id) {
      return;
    }

    inBackground(
      checkExerciseDependencies(exercise.id).then((warning) => {
        setDependencyWarning(warning);
        setDeleteConfirmVisible(true);
      }),
      'ViewExerciseModal.checkExerciseDependencies'
    );
  };

  const handleConfirmDelete = async () => {
    if (!exercise?.id) {
      return;
    }

    setIsDeleting(true);
    try {
      await ExerciseService.deleteExercise(exercise.id);
      setDeleteConfirmVisible(false);
      nested.closeAfterNested();
      onExerciseDeleted?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common.deleteFailed');
      showSnackbar('error', msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const isAppExercise = exercise?.source === 'app';

  const menuItems: BottomPopUpMenuItem[] = [
    {
      icon: Pencil,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.editExercise'),
      description: t('exercises.viewExercise.editExerciseDescription'),
      onPress: handleEdit,
    },
    {
      icon: Share2,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.share'),
      description: t('exercises.viewExercise.shareDescription'),
      onPress: handleShare,
    },
    {
      icon: Copy,
      iconColor: theme.colors.accent.primary,
      title: t('exercises.viewExercise.duplicate'),
      description: t('exercises.viewExercise.duplicateDescription'),
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      onPress: handleDuplicate,
    },
    ...(!isAppExercise
      ? [
          {
            icon: Trash2,
            iconColor: theme.colors.status.error,
            title: t('exercises.viewExercise.delete'),
            description: t('exercises.viewExercise.deleteDescription'),
            titleColor: theme.colors.status.error,
            onPress: handleDeletePress,
          } satisfies BottomPopUpMenuItem,
        ]
      : []),
  ];

  const displayName = exercise?.name ?? t('exercises.manageExerciseData.unknownExercise');
  const hasHistory = stats.state.status === 'ready' && stats.state.stats.days.length > 0;
  const neverDone =
    !exercise?.id ||
    (stats.state.status === 'ready' && stats.state.stats.workoutCount === 0 && !hasHistory);
  const activeTab: ExerciseTab = selectedTab ?? (neverDone ? 'instructions' : 'summary');
  const tabOptions = [
    { value: 'summary', label: t('exercises.viewExercise.tabs.summary') },
    { value: 'history', label: t('exercises.viewExercise.tabs.history') },
    { value: 'instructions', label: t('exercises.viewExercise.tabs.instructions') },
  ];

  const openInstructions = () => setSelectedTab('instructions');

  const renderTabContent = () => {
    if (!exercise) {
      return null;
    }

    if (activeTab === 'instructions') {
      return (
        <ExerciseInstructionsTab exercise={exercise} displayName={displayName} onClose={onClose} />
      );
    }

    if (!exercise.id) {
      return <ExerciseTabEmpty kind={activeTab} onSeeInstructions={openInstructions} />;
    }

    if (stats.state.status === 'idle' || stats.state.status === 'loading') {
      return <ExerciseTabLoading />;
    }

    if (stats.state.status === 'error') {
      return <ExerciseTabError onRetry={stats.retry} />;
    }

    if (activeTab === 'history' && stats.state.stats.days.length === 0) {
      return <ExerciseTabEmpty kind="history" onSeeInstructions={openInstructions} />;
    }

    if (activeTab === 'summary' && stats.state.stats.workoutCount === 0) {
      return <ExerciseTabEmpty kind="summary" onSeeInstructions={openInstructions} />;
    }

    if (activeTab === 'summary') {
      return (
        <ExerciseSummaryTab
          exerciseId={exercise.id}
          stats={stats.state.stats}
          avgFrequency={stats.state.avgFrequency}
          strengthGrade={workoutLocked ? undefined : strengthGrade}
        />
      );
    }

    return (
      <ExerciseHistoryTab
        exerciseId={exercise.id}
        stats={stats.state.stats}
        workoutNames={stats.state.workoutNames}
        onOpenWorkout={setOpenedWorkoutId}
      />
    );
  };

  if (!visible) {
    return null;
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={displayName}
      headerRight={
        <HeaderMenuButton
          flatInk={theme.colors.text.primary}
          onPress={() => setIsMenuVisible(true)}
        />
      }
      fixedContent={
        !isLoadingData && exercise ? (
          <View className="px-4 pb-3 pt-2">
            <SegmentedControl
              options={tabOptions}
              value={activeTab}
              onValueChange={(value) => setSelectedTab(value as ExerciseTab)}
            />
          </View>
        ) : undefined
      }
    >
      {isLoadingData || !exercise ? (
        <View className="flex-1 items-center justify-center p-8">
          <Text style={{ color: theme.colors.text.secondary }}>
            {isLoadingData ? t('common.loading') : t('common.notFound')}
          </Text>
        </View>
      ) : (
        renderTabContent()
      )}

      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={isMenuVisible}
          onClose={() => setIsMenuVisible(false)}
          title={displayName}
          subtitle={t('exercises.viewExercise.exerciseOptions')}
          items={menuItems}
        />
      </NestedModalScope>
      <NestedModalScope closer={nested}>
        <ConfirmationModal
          visible={deleteConfirmVisible}
          onClose={() => setDeleteConfirmVisible(false)}
          onConfirm={handleConfirmDelete}
          title={t('exercises.viewExercise.delete')}
          message={t('exercises.manageExerciseData.deleteExerciseWarning')}
          confirmLabel={t('common.delete')}
          variant="destructive"
          isLoading={isDeleting}
          warning={dependencyWarning}
        />
      </NestedModalScope>
      <NestedModalScope closer={nested}>
        <GenericEditModal
          visible={editModalVisible}
          onClose={handleCloseEditModal}
          title={t('exercises.viewExercise.editExercise')}
          fields={editFields}
          initialValues={editInitialValues}
          onSave={handleSaveEdit}
          confirmSave={confirmEditSave}
          isLoading={isLoadingEdit}
          loadError={editError ?? undefined}
        />
      </NestedModalScope>
      <NestedModalScope closer={nested}>
        <PastWorkoutDetailModal
          visible={openedWorkoutId !== null}
          onClose={() => setOpenedWorkoutId(null)}
          workoutId={openedWorkoutId ?? undefined}
          onDeleted={() => {
            setOpenedWorkoutId(null);
            stats.retry();
          }}
          onSetsSaved={stats.retry}
        />
      </NestedModalScope>
    </FullScreenModal>
  );
}
