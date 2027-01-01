import { Q } from '@nozbe/watermelondb';
import { type SetStateAction, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_REST_SECONDS } from '@/constants/restTimer';
import type { WorkoutType } from '@/constants/workoutTypes';
import { DEFAULT_WORKOUT_TYPE, isWorkoutType } from '@/constants/workoutTypes';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { findLiveIds } from '@/database/findLiveIds';
import Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFormFields } from '@/hooks/useFormFields';
import type { WorkoutDraft } from '@/utils/drafts/schemas';
import { parseExerciseTrackingType, trackingFields } from '@/utils/exerciseTracking';
import { handleError } from '@/utils/handleError';
import { normalizeNote } from '@/utils/noteText';
import { type ProgressionRule, toProgressionRule } from '@/utils/progressionRuleSchema';
import {
  addNewExercises,
  appendExercises,
  arrangeExercises,
  ensureRows,
  type RoutineExercise,
  toggleSuperset,
  withRows,
} from '@/utils/routineExercises';
import {
  hasInvalidRow,
  type RoutineSetRow,
  rowsFromUniform,
  toTemplateSetRows,
} from '@/utils/routineSets';
import {
  extractExerciseMetadata,
  getExerciseIconConfig,
  isBodyweightExercise,
  transformScheduleDays,
  validateWorkoutTitle,
} from '@/utils/workout';
import {
  DEFAULT_WORKOUT_INSIGHTS_TYPE,
  parseWorkoutInsightsType,
  type WorkoutInsightsType,
} from '@/utils/workoutInsightsType';

import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

export interface UseWorkoutFormParams {
  templateId?: string;
  sourceWorkoutLogId?: string;
  onSaveSuccess?: () => void;
  initialTitle?: string;
}

const FALLBACK_SUGGESTION = { weightKg: 0, reps: 10 };

type WorkoutFields = Omit<WorkoutDraft, 'exercises' | 'insights' | 'type'> & {
  insights: WorkoutInsightsType;
  type: WorkoutType;
  exercises: RoutineExercise[];
};

function blankWorkout(title: string): WorkoutFields {
  return {
    title,
    description: '',
    insights: DEFAULT_WORKOUT_INSIGHTS_TYPE,
    type: DEFAULT_WORKOUT_TYPE,
    icon: undefined,
    days: [],
    planIds: [],
    exercises: [],
  };
}

export function useWorkoutForm({
  templateId,
  sourceWorkoutLogId,
  onSaveSuccess,
  initialTitle,
}: UseWorkoutFormParams = {}) {
  const { t } = useTranslation();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const { defaultRestSeconds } = useSettings();
  const { showSnackbar } = useSnackbar();
  const theme = useTheme();
  const isEditMode = !!templateId;
  const isPrefillMode = !!sourceWorkoutLogId;

  const [form, setField, setForm] = useFormFields<WorkoutFields>(() =>
    blankWorkout(initialTitle ?? '')
  );
  const {
    title: workoutTitle,
    description,
    insights: workoutInsights,
    type: workoutType,
    icon,
    days: selectedDays,
    planIds: selectedPlanIds,
    exercises,
  } = form;
  const [titleError, setTitleError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(isEditMode || isPrefillMode);
  const [isSaving, setIsSaving] = useState(false);

  const setDescription = useCallback((value: string) => setField('description', value), [setField]);
  const setWorkoutInsights = useCallback(
    (value: WorkoutInsightsType) => setField('insights', value),
    [setField]
  );
  const setWorkoutType = useCallback((value: WorkoutType) => setField('type', value), [setField]);
  const setIcon = useCallback((value: string | undefined) => setField('icon', value), [setField]);
  const setSelectedPlanIds = useCallback(
    (value: SetStateAction<string[]>) => setField('planIds', value),
    [setField]
  );
  const setExercises = useCallback(
    (value: SetStateAction<RoutineExercise[]>) => setField('exercises', value),
    [setField]
  );
  const updateExercise = useCallback(
    (key: string, update: (exercise: RoutineExercise) => RoutineExercise) =>
      setExercises((previous) =>
        previous.map((exercise) => (exercise.key === key ? update(exercise) : exercise))
      ),
    [setExercises]
  );

  const draftValue = useMemo<WorkoutDraft>(
    () => ({
      ...form,
      exercises: form.exercises.map(({ key, name, ...exercise }) => exercise),
    }),
    [form]
  );

  const loadTemplate = useCallback(async () => {
    if (!isEditMode || !templateId) {
      return;
    }

    setIsLoading(true);
    try {
      const [{ template, templateExercises, sets, schedule }, planMemberships] = await Promise.all([
        WorkoutTemplateService.getTemplateWithDetails(templateId),
        WorkoutPlanRepository.getMembershipsForTemplate(templateId).fetch(),
      ]);

      const standaloneDays = transformScheduleDays(schedule);
      setForm((current) => ({
        ...current,
        title: template.name ?? '',
        description: template.description || '',
        insights: parseWorkoutInsightsType(template.workoutInsightsType),
        type: isWorkoutType(template.type) ? template.type : DEFAULT_WORKOUT_TYPE,
        icon: template.icon ?? undefined,
        days: standaloneDays.length > 0 ? standaloneDays : (template.weekDaysJson ?? []),
        planIds: planMemberships.map((membership) => membership.planId),
      }));

      const exercisesInWorkout = await WorkoutTemplateService.convertTemplateExercisesToUI(
        templateExercises,
        sets
      );

      const loaded = exercisesInWorkout.map((item) => {
        const metadata = extractExerciseMetadata(item);

        return { ...metadata, id: item.id, name: item.label, setRows: ensureRows(metadata) };
      });
      setForm((current) => ({ ...current, exercises: appendExercises([], loaded) }));
    } catch (error) {
      handleError(error, 'useWorkoutForm.loadTemplate', {
        snackbarMessage: t('createWorkout.loadError'),
        consoleMessage: 'Error loading template:',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isEditMode, templateId, t, setForm]);

  useEffect(() => {
    if (!isEditMode) {
      return;
    }

    const runLoad = () => {
      void loadTemplate();
    };

    runLoad();
  }, [isEditMode, loadTemplate]);

  const loadPrefill = useCallback(async () => {
    if (!sourceWorkoutLogId) {
      return;
    }

    setIsLoading(true);
    try {
      const prefill = await WorkoutTemplateService.getWorkoutRoutinePrefill(sourceWorkoutLogId);
      if (!prefill) {
        return;
      }

      setForm((current) => ({
        ...current,
        title: prefill.title,
        type:
          isWorkoutType(prefill.type) && prefill.type !== 'free'
            ? prefill.type
            : DEFAULT_WORKOUT_TYPE,
        icon: prefill.icon ?? undefined,
        days: [],
        planIds: [],
        exercises: appendExercises([], prefill.exercises),
      }));
    } catch (error) {
      handleError(error, 'useWorkoutForm.loadPrefill', {
        snackbarMessage: t('createWorkout.loadError'),
        consoleMessage: 'Error loading workout for routine:',
      });
    } finally {
      setIsLoading(false);
    }
  }, [sourceWorkoutLogId, setForm, t]);

  useEffect(() => {
    if (!isPrefillMode) {
      return;
    }

    const runLoad = () => {
      void loadPrefill();
    };

    runLoad();
  }, [isPrefillMode, loadPrefill]);

  const updateWorkoutTitle = useCallback(
    (value: string) => {
      setField('title', value);
      setTitleError(null);
    },
    [setField]
  );

  const toggleDay = useCallback(
    (index: number) => {
      setField('days', (days) =>
        days.includes(index) ? days.filter((d) => d !== index) : [...days, index].sort()
      );
    },
    [setField]
  );

  const addExercises = useCallback(
    async (exerciseIds: string[]) => {
      const ids = [...new Set(exerciseIds)];
      const records = await fetchByIds<Exercise>(
        'exercises',
        'id',
        ids,
        Q.where('deleted_at', Q.eq(null))
      );
      const recordsById = new Map(records.map((record) => [record.id, record]));
      const additions = await Promise.all(
        ids
          .flatMap((id) => recordsById.get(id) ?? [])
          .map(async (exercise) => {
            const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise(
              exercise.id
            ).catch(() => FALLBACK_SUGGESTION);
            const isBodyweight = isBodyweightExercise(exercise.equipmentType);
            const fields = trackingFields(parseExerciseTrackingType(exercise.trackingType));
            const uniform = {
              sets: 1,
              reps: fields.includes('reps') ? suggestion.reps : 0,
              weight: isBodyweight || !fields.includes('weight') ? 0 : suggestion.weightKg,
              setType: 'normal',
            };

            return {
              ...uniform,
              id: exercise.id,
              name: exercise.name ?? '',
              isBodyweight,
              trackingType: parseExerciseTrackingType(exercise.trackingType),
              restTimeAfter: defaultRestSeconds ?? DEFAULT_REST_SECONDS,
              setRows: rowsFromUniform(uniform),
            };
          })
      );

      setExercises((previous) => addNewExercises(previous, additions));
    },
    [defaultRestSeconds, setExercises]
  );

  const updateRows = useCallback(
    (key: string, update: (rows: RoutineSetRow[]) => RoutineSetRow[]) =>
      updateExercise(key, (exercise) => withRows(exercise, update(exercise.setRows))),
    [updateExercise]
  );
  const setRest = useCallback(
    (key: string, seconds: number) =>
      updateExercise(key, (exercise) => ({ ...exercise, restTimeAfter: seconds })),
    [updateExercise]
  );
  const setNotes = useCallback(
    (key: string, notes: string) =>
      updateExercise(key, (exercise) => ({ ...exercise, notes: normalizeNote(notes) })),
    [updateExercise]
  );
  const setRule = useCallback(
    (key: string, progression: ProgressionRule | null) =>
      updateExercise(key, (exercise) => ({ ...exercise, progression })),
    [updateExercise]
  );
  const toggleExerciseSuperset = useCallback(
    (key: string) => setExercises((previous) => toggleSuperset(previous, key)),
    [setExercises]
  );
  const applyArrangement = useCallback(
    (arrangement: { orderedIds: string[]; removedIds: string[] }) =>
      setExercises((previous) => arrangeExercises(previous, arrangement)),
    [setExercises]
  );

  const handleSave = useCallback(async () => {
    const titleValidation = validateWorkoutTitle(workoutTitle);
    if (!titleValidation.valid) {
      setTitleError(t('createWorkout.validation.titleRequiredMessage'));
      return;
    }

    const unfinished = exercises.find((exercise) =>
      hasInvalidRow(exercise.setRows, exercise.isBodyweight)
    );
    if (unfinished) {
      showSnackbar('error', t('routineEditor.invalidValue', { name: unfinished.name }));
      return;
    }

    setIsSaving(true);
    try {
      const exercisesInWorkout = exercises.map(({ key, name, ...exercise }) => {
        const { icon, iconBgColor, iconColor } = getExerciseIconConfig(
          theme,
          exercise.isBodyweight
        );

        return {
          ...exercise,
          label: name,
          description: '',
          icon,
          iconBgColor,
          iconColor,
          setRows: toTemplateSetRows(exercise.setRows, exercise.trackingType),
        };
      });

      await WorkoutTemplateService.saveTemplate({
        templateId: isEditMode ? templateId : undefined,
        name: workoutTitle.trim(),
        description: description.trim() || undefined,
        workoutInsightsType: workoutInsights,
        type: workoutType,
        icon: icon ?? undefined,
        exercises: exercisesInWorkout,
        selectedDays,
        planIds: selectedPlanIds,
      });

      if (!isEditMode) {
        triggerConfetti(ConfettiActivity.FIRST_WORKOUT_CREATED);
      }

      onSaveSuccess?.();
    } catch (error) {
      handleError(error, 'useWorkoutForm.saveTemplate', {
        snackbarMessage: t('createWorkout.saveError'),
        consoleMessage: 'Error saving template:',
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    workoutTitle,
    t,
    exercises,
    theme,
    showSnackbar,
    isEditMode,
    templateId,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    onSaveSuccess,
    triggerConfetti,
  ]);

  const restoreForm = useCallback(
    async (saved: WorkoutDraft, canApply: () => boolean = () => true) => {
      const [records, planIds] = await Promise.all([
        fetchByIds<Exercise>(
          'exercises',
          'id',
          saved.exercises.map((item) => item.id),
          Q.where('deleted_at', Q.eq(null))
        ),
        findLiveIds('workout_plans', saved.planIds),
      ]);
      if (!canApply()) {
        return;
      }

      const recordsById = new Map(records.map((record) => [record.id, record]));
      const restored = saved.exercises.flatMap(({ progression, ...rest }) => {
        const exercise = recordsById.get(rest.id);
        const metadata = {
          ...rest,
          trackingType: parseExerciseTrackingType(rest.trackingType),
          progression: toProgressionRule(progression),
        };

        return exercise
          ? [{ ...metadata, name: exercise.name ?? '', setRows: ensureRows(metadata) }]
          : [];
      });

      setForm({
        ...saved,
        insights: parseWorkoutInsightsType(saved.insights),
        type: isWorkoutType(saved.type) ? saved.type : DEFAULT_WORKOUT_TYPE,
        planIds: saved.planIds.filter((id) => planIds.has(id)),
        exercises: appendExercises([], restored),
      });
    },
    [setForm]
  );

  const resetForm = useCallback(() => {
    setForm(blankWorkout(initialTitle ?? ''));
    setTitleError(null);
  }, [initialTitle, setForm]);

  return {
    draftValue,
    restoreForm,
    resetForm,
    workoutTitle,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    focusedField,
    isLoading,
    isSaving,
    exercises,
    isEditMode,

    titleError,
    setWorkoutTitle: updateWorkoutTitle,
    setDescription,
    setWorkoutInsights,
    setWorkoutType,
    setIcon,
    setSelectedPlanIds,
    setFocusedField,

    toggleDay,
    addExercises,
    updateRows,
    setRest,
    setNotes,
    setRule,
    toggleSuperset: toggleExerciseSuperset,
    applyArrangement,
    handleSave,
    showConfetti,
  };
}
