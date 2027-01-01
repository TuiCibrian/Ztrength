import { Q } from '@nozbe/watermelondb';
import {
  ArrowUpDown,
  Dumbbell,
  Link2,
  StickyNote,
  Trash2,
  TrendingUp,
  Unlink,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { AddExercisesModal } from '@/components/modals/AddExercisesModal';
import { ReorderExercisesModal } from '@/components/modals/ReorderExercisesModal';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { getGroupColor, getGroupPosition } from '@/components/theme/OptionsMultiSelector/utils';
import {
  ProgressionRuleSheet,
  progressionRuleSummary,
} from '@/components/workout/ProgressionRuleEditor';
import { RestDurationSheet } from '@/components/workout/session/RestDurationSheet';
import { SetTypeSheet } from '@/components/workout/session/SetTypeSheet';
import type Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { ProgressionRule } from '@/utils/progressionRuleSchema';
import { resolveRestSeconds } from '@/utils/restTimer';
import type { RoutineExercise } from '@/utils/routineExercises';
import { removeSet, type RoutineSetRow, setNumbers, setSetType } from '@/utils/routineSets';
import { workoutSetBadgeKey, workoutSetTypeNameKey } from '@/utils/workoutSetCompletion';

import { RoutineExerciseCard } from './RoutineExerciseCard';
import { RoutineNotesSheet } from './RoutineNotesSheet';

type Panel =
  | { kind: 'add' }
  | { kind: 'reorder' }
  | { kind: 'menu' | 'rest' | 'notes' | 'rule'; key: string }
  | { kind: 'set'; key: string; index: number };

const NO_MODELS: ReadonlyMap<string, Exercise> = new Map();

const loadModels = async (ids: string) => {
  const records = await fetchByIds<Exercise>(
    'exercises',
    'id',
    ids.split(','),
    Q.where('deleted_at', Q.eq(null))
  );

  return new Map(records.map((record) => [record.id, record]));
};

export function RoutineExercisesSection({
  exercises,
  isLoading,
  addExercises,
  updateRows,
  setRest,
  setNotes,
  setRule,
  toggleSuperset,
  applyArrangement,
}: {
  exercises: RoutineExercise[];
  isLoading: boolean;
  addExercises: (exerciseIds: string[]) => Promise<void>;
  updateRows: (key: string, update: (rows: RoutineSetRow[]) => RoutineSetRow[]) => void;
  setRest: (key: string, seconds: number) => void;
  setNotes: (key: string, notes: string) => void;
  setRule: (key: string, rule: ProgressionRule | null) => void;
  toggleSuperset: (key: string) => void;
  applyArrangement: (arrangement: { orderedIds: string[]; removedIds: string[] }) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { defaultRestSeconds, units: accountUnits } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const { formatInteger } = useFormatAppNumber();
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => setPanel(null);

  const modelIds = [...new Set(exercises.map((exercise) => exercise.id))].sort().join(',');
  const models = useKeyedAsync(modelIds || null, loadModels, NO_MODELS, {
    scope: 'RoutineExercisesSection.models',
  });
  const modelsById = models.isLoading ? models.previous : models.value;

  const grouping = exercises.map(({ key, name, groupId }) => ({
    id: key,
    label: name,
    description: '',
    icon: Dumbbell,
    iconBgColor: '',
    iconColor: '',
    groupId,
  }));

  const restOf = (exercise: RoutineExercise) =>
    resolveRestSeconds(exercise.restTimeAfter, defaultRestSeconds);

  const exerciseMenuItems = (exercise: RoutineExercise): BottomPopUpMenuItem[] => {
    const index = exercises.indexOf(exercise);
    const { key } = exercise;

    return [
      {
        icon: ArrowUpDown,
        title: t('routineEditor.menu.reorder'),
        testID: 'routine-menu-reorder',
        onPress: () => setPanel({ kind: 'reorder' }),
      },
      ...(exercise.groupId || index < exercises.length - 1
        ? [
            {
              icon: exercise.groupId ? Unlink : Link2,
              title: exercise.groupId
                ? t('routineEditor.menu.removeSuperset')
                : t('routineEditor.menu.supersetNext'),
              testID: 'routine-menu-superset',
              onPress: () => toggleSuperset(key),
            },
          ]
        : []),
      {
        icon: TrendingUp,
        title: t('routineEditor.menu.rule'),
        testID: 'routine-menu-rule',
        onPress: () => setPanel({ kind: 'rule', key }),
      },
      {
        icon: StickyNote,
        title: t('routineEditor.menu.notes'),
        testID: 'routine-menu-notes',
        onPress: () => setPanel({ kind: 'notes', key }),
      },
      {
        icon: Trash2,
        iconColor: theme.colors.status.error,
        titleColor: theme.colors.status.error,
        title: t('routineEditor.menu.remove'),
        testID: 'routine-menu-remove',
        onPress: () =>
          applyArrangement({ orderedIds: exercises.map((item) => item.key), removedIds: [key] }),
      },
    ];
  };

  const renderPanel = () => {
    if (!panel) {
      return null;
    }

    if (panel.kind === 'add') {
      return (
        <AddExercisesModal
          visible
          onClose={close}
          addedExerciseIds={exercises.map((exercise) => exercise.id)}
          onAdd={addExercises}
        />
      );
    }

    if (panel.kind === 'reorder') {
      return (
        <ReorderExercisesModal
          visible
          onClose={close}
          items={exercises.map((exercise) => ({
            id: exercise.key,
            name: exercise.name,
            exercise: modelsById.get(exercise.id),
            groupId: exercise.groupId,
            performedSets: 0,
          }))}
          onDone={async (result) => {
            applyArrangement(result);
            return true;
          }}
        />
      );
    }

    const exercise = exercises.find((item) => item.key === panel.key);
    if (!exercise) {
      return null;
    }

    switch (panel.kind) {
      case 'menu':
        return (
          <BottomPopUpMenu
            visible
            onClose={close}
            title={exercise.name}
            items={exerciseMenuItems(exercise)}
          />
        );
      case 'set': {
        const row = exercise.setRows[panel.index];
        if (!row) {
          return null;
        }

        const numbers = setNumbers(exercise.setRows);
        const number = numbers[panel.index];
        const normalMark = formatInteger(
          numbers.slice(0, panel.index).filter((value) => value != null).length + 1,
          { useGrouping: false }
        );
        let title = t(workoutSetTypeNameKey(row.setType));
        if (workoutSetBadgeKey(row.setType) === null && number != null) {
          title = t('trainingFlow.setLabel', { number: formatInteger(number) });
        }

        return (
          <SetTypeSheet
            title={title}
            normalMark={normalMark}
            current={row.setType}
            onSelect={(type) =>
              updateRows(exercise.key, (rows) => setSetType(rows, panel.index, type))
            }
            onRemove={
              exercise.setRows.length > 1
                ? () => updateRows(exercise.key, (rows) => removeSet(rows, panel.index))
                : undefined
            }
            onClose={close}
          />
        );
      }

      case 'rest':
        return (
          <RestDurationSheet
            initialSeconds={restOf(exercise)}
            onSave={async (seconds) => {
              setRest(exercise.key, seconds);
              return true;
            }}
            onClose={close}
          />
        );
      case 'notes':
        return (
          <RoutineNotesSheet
            exerciseName={exercise.name}
            initialNote={exercise.notes ?? ''}
            onSave={(notes) => setNotes(exercise.key, notes)}
            onClose={close}
          />
        );
      case 'rule':
        return (
          <ProgressionRuleSheet
            exerciseName={exercise.name}
            units={unitsFor(exercise.id)}
            plannedWeightKg={exercise.weight}
            value={exercise.progression}
            onChange={(rule) => setRule(exercise.key, rule)}
            onClose={close}
          />
        );
    }
  };

  const addButton = (
    <View className="px-4 pt-3">
      <ListAddButton
        label={t('trainingFlow.addExercise')}
        onPress={() => setPanel({ kind: 'add' })}
        testID="routine-add-exercise"
      />
    </View>
  );

  return (
    <View>
      {isLoading ? (
        <View className="items-center justify-center py-8">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      ) : (
        <>
          {exercises.length === 0 ? (
            <Text className="px-4 py-2 text-center text-text-secondary">
              {t('createWorkout.noExercisesPlaceholder')}
            </Text>
          ) : null}
          {exercises.map((exercise, index) => (
            <RoutineExerciseCard
              key={exercise.key}
              exercise={exercise}
              model={modelsById.get(exercise.id)}
              units={unitsFor(exercise.id)}
              distanceUnits={accountUnits}
              restSeconds={restOf(exercise)}
              ruleSummary={
                exercise.progression
                  ? progressionRuleSummary(t, exercise.progression, (value) =>
                      formatInteger(value, { useGrouping: false })
                    )
                  : undefined
              }
              group={
                exercise.groupId
                  ? {
                      position: getGroupPosition(grouping, index),
                      color: getGroupColor(exercise.groupId, theme, grouping),
                    }
                  : undefined
              }
              onRows={(update) => updateRows(exercise.key, update)}
              onReorder={() => setPanel({ kind: 'reorder' })}
              onMenu={() => setPanel({ kind: 'menu', key: exercise.key })}
              onNotes={() => setPanel({ kind: 'notes', key: exercise.key })}
              onRest={() => setPanel({ kind: 'rest', key: exercise.key })}
              onRule={() => setPanel({ kind: 'rule', key: exercise.key })}
              onSetMenu={(setIndex) =>
                setPanel({ kind: 'set', key: exercise.key, index: setIndex })
              }
            />
          ))}
          {addButton}
        </>
      )}
      {renderPanel()}
    </View>
  );
}
