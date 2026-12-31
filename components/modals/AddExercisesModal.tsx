import { Search, X } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import { CreateExerciseButton } from '@/components/workout/CreateExerciseButton';
import { describeExerciseRow } from '@/components/workout/describeExerciseRow';
import type Exercise from '@/database/models/Exercise';
import {
  MUSCLE_GROUP_FILTER_IDS,
  type MuscleGroupFilterId,
  muscleGroupsOfFilters,
} from '@/database/models/muscleGroupFamily';
import { useCreatableExercises } from '@/hooks/useCreatableExercises';
import { useExerciseRestrictions } from '@/hooks/useExerciseRestrictions';
import { useExercises } from '@/hooks/useExercises';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';

import { AddExerciseRow } from './exercisePicker/AddExerciseRow';
import {
  EQUIPMENT_FILTER_IDS,
  EQUIPMENT_FILTER_KEYS,
  type EquipmentFilterId,
  MUSCLE_FILTER_KEYS,
  MUSCLE_LABEL_KEYS,
  RECENT_EXERCISE_LIMIT,
} from './exercisePicker/addExercisesModel';
import { ExerciseFilterSheet } from './exercisePicker/ExerciseFilterSheet';
import { ExercisePickerCreate } from './exercisePicker/ExercisePickerCreate';
import { fetchRecentExercises } from './exercisePicker/recentExercises';
import { FullScreenModal } from './FullScreenModal';

type AddExercisesModalProps = {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  addedExerciseIds?: readonly string[];
  onAdd: (exerciseIds: string[]) => Promise<void>;
};

type Filters = { equipment: EquipmentFilterId | null; muscle: MuscleGroupFilterId | null };

const NO_FILTERS: Filters = { equipment: null, muscle: null };

const NO_EXERCISES: Exercise[] = [];

export function AddExercisesModal({
  visible,
  onClose,
  onShow,
  addedExerciseIds,
  onAdd,
}: AddExercisesModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [searchQuery, setSearchQuery] = useKeyedState<string>(
    (previous) => (previous === undefined || !visible ? '' : previous.value),
    [visible]
  );
  const [filters, setFilters] = useKeyedState<Filters>(
    (previous) => (previous === undefined || !visible ? NO_FILTERS : previous.value),
    [visible]
  );
  const [selectedIds, setSelectedIds] = useKeyedState<string[]>(
    (previous) => (previous === undefined || !visible ? [] : previous.value),
    [visible]
  );
  const [openSheet, setOpenSheet] = useKeyedState<keyof Filters | null>(
    (previous) => (previous === undefined || !visible ? null : previous.value),
    [visible]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  const searchTerm = searchQuery.trim() || undefined;
  const hasFilters = filters.equipment !== null || filters.muscle !== null;
  const showsSections = searchTerm === undefined && !hasFilters;

  const list = useExercises({
    visible,
    enableReactivity: true,
    searchTerm,
    muscleGroups: filters.muscle ? muscleGroupsOfFilters([filters.muscle]) : undefined,
    equipmentTypes: filters.equipment ? [filters.equipment] : undefined,
    initialLimit: 20,
    batchSize: 20,
  });
  const creatable = useCreatableExercises(list.exercises, visible, searchQuery);
  const recent = useKeyedAsync(
    visible ? RECENT_EXERCISE_LIMIT : null,
    fetchRecentExercises,
    NO_EXERCISES,
    { scope: 'AddExercisesModal.recent' }
  );

  const { active: restrictions } = useExerciseRestrictions();
  const restrictionKindById = useMemo(
    () => new Map(restrictions.map((restriction) => [restriction.exerciseId, restriction.kind])),
    [restrictions]
  );

  const added = new Set(addedExerciseIds);
  const selected = new Set(selectedIds);
  const toAdd = selectedIds.filter((id) => !added.has(id));

  const recentExercises = showsSections ? recent.value : NO_EXERCISES;
  const recentIds = new Set(recentExercises.map((exercise) => exercise.id));
  const otherExercises = creatable.exercises.filter((exercise) => !recentIds.has(exercise.id));
  const isLoading =
    (list.isLoading && creatable.exercises.length === 0) || (showsSections && recent.isLoading);
  const isEmpty = recentExercises.length === 0 && otherExercises.length === 0;

  const toggle = (id: string) => {
    if (submitting.current) {
      return;
    }

    setSelectedIds((previous) =>
      previous.includes(id) ? previous.filter((other) => other !== id) : [...previous, id]
    );
  };

  const submit = async () => {
    if (submitting.current || toAdd.length === 0) {
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    try {
      await onAdd(toAdd);
      onClose();
    } catch (error) {
      handleError(error, 'AddExercisesModal.submit', { snackbarMessage: t('addExercises.error') });
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  const renderRow = (exercise: Exercise) => {
    const isAdded = added.has(exercise.id);
    const muscle = t(MUSCLE_LABEL_KEYS[exercise.muscleGroup] ?? MUSCLE_LABEL_KEYS.other);
    const description = describeExerciseRow(muscle, restrictionKindById.get(exercise.id), t);

    return (
      <AddExerciseRow
        key={exercise.id}
        exercise={exercise}
        subtitle={
          isAdded
            ? t('common.joinBullet', { first: description, second: t('addExercises.alreadyAdded') })
            : description
        }
        selected={isAdded ? false : selected.has(exercise.id)}
        added={isAdded}
        onToggle={toggle}
      />
    );
  };

  const renderSectionTitle = (title: string) => (
    <Text className="px-4 pb-2 pt-4 text-sm font-semibold text-text-secondary">{title}</Text>
  );

  const renderList = () => {
    if (isLoading) {
      return (
        <View className="items-center justify-center py-12">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (isEmpty) {
      return (
        <Text className="px-4 py-12 text-center text-base text-text-secondary">
          {searchTerm
            ? t('workouts.addExercise.noExercisesFound', { query: searchTerm })
            : t('addExercises.noMatches')}
        </Text>
      );
    }

    return (
      <View>
        {recentExercises.length > 0 ? (
          <View>
            {renderSectionTitle(t('addExercises.recent'))}
            {recentExercises.map(renderRow)}
          </View>
        ) : null}
        {showsSections && otherExercises.length > 0
          ? renderSectionTitle(t('addExercises.all'))
          : null}
        {otherExercises.map(renderRow)}
      </View>
    );
  };

  const equipmentOptions = EQUIPMENT_FILTER_IDS.map((id) => ({
    id,
    label: t(EQUIPMENT_FILTER_KEYS[id]),
  }));
  const muscleOptions = MUSCLE_GROUP_FILTER_IDS.map((id) => ({
    id,
    label: t(MUSCLE_FILTER_KEYS[id]),
  }));

  const renderFilterButton = (key: keyof Filters, label: string, testID: string) => (
    <View className="min-w-0 flex-1">
      <Button
        label={label}
        variant={filters[key] ? 'accent' : 'secondary'}
        size="sm"
        width="full"
        onPress={() => setOpenSheet(key)}
        testID={testID}
      />
    </View>
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      onShow={onShow}
      closable={!isSubmitting}
      title={t('addExercises.title')}
      cancelLabel={t('common.cancel')}
      headerRight={
        <TextButton
          label={t('addExercises.create')}
          tone="inherit"
          onPress={() => creatable.setNewName(searchQuery.trim())}
          testID="add-exercises-create"
        />
      }
      fixedContent={
        <View className="gap-3 px-4 py-3">
          <TextInput
            label=""
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('addExercises.searchPlaceholder')}
            icon={<Search size={theme.iconSize.lg} color={theme.colors.text.tertiary} />}
          />
          <View className="flex-row items-center gap-2">
            {renderFilterButton(
              'equipment',
              filters.equipment
                ? t(EQUIPMENT_FILTER_KEYS[filters.equipment])
                : t('addExercises.allEquipment'),
              'add-exercises-filter-equipment'
            )}
            {renderFilterButton(
              'muscle',
              filters.muscle ? t(MUSCLE_FILTER_KEYS[filters.muscle]) : t('addExercises.allMuscles'),
              'add-exercises-filter-muscle'
            )}
            {hasFilters ? (
              <IconButton
                icon={X}
                size="sm"
                variant="ghost"
                accessibilityLabel={t('addExercises.clearFilters')}
                onPress={() => setFilters(NO_FILTERS)}
              />
            ) : null}
          </View>
        </View>
      }
      footer={
        toAdd.length > 0 ? (
          <Button
            label={t('addExercises.add', { count: toAdd.length })}
            variant="gradientCta"
            size="md"
            width="full"
            onPress={submit}
            disabled={isSubmitting}
            loading={isSubmitting}
            testID="add-exercises-submit"
          />
        ) : undefined
      }
    >
      {renderList()}
      <View className="gap-3 px-4 py-3">
        {list.hasMore && !isLoading ? (
          <Button
            label={list.isLoadingMore ? t('common.loading') : t('common.loadMore')}
            variant="outline"
            size="md"
            width="full"
            onPress={list.loadMore}
            disabled={list.isLoadingMore}
            loading={list.isLoadingMore}
          />
        ) : null}
        <CreateExerciseButton
          query={searchQuery}
          exercises={[...recentExercises, ...creatable.exercises]}
          onPress={creatable.setNewName}
        />
      </View>

      <ExerciseFilterSheet
        visible={visible ? openSheet === 'equipment' : false}
        title={t('addExercises.equipment')}
        allLabel={t('addExercises.allEquipment')}
        options={equipmentOptions}
        selected={filters.equipment}
        onSelect={(equipment) => setFilters((previous) => ({ ...previous, equipment }))}
        onClose={() => setOpenSheet(null)}
      />
      <ExerciseFilterSheet
        visible={visible ? openSheet === 'muscle' : false}
        title={t('addExercises.muscle')}
        allLabel={t('addExercises.allMuscles')}
        options={muscleOptions}
        selected={filters.muscle}
        onSelect={(muscle) => setFilters((previous) => ({ ...previous, muscle }))}
        onClose={() => setOpenSheet(null)}
      />
      <ExercisePickerCreate
        picker={creatable}
        onCreated={(exercise) =>
          setSelectedIds((previous) =>
            previous.includes(exercise.id) ? previous : [...previous, exercise.id]
          )
        }
      />
    </FullScreenModal>
  );
}
