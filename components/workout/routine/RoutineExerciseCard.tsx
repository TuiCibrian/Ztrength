import { MoreVertical, Plus, Timer } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { IconButton } from '@/components/theme/IconButton';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { GroupPosition } from '@/components/theme/OptionsMultiSelector/utils';
import { QuietButton } from '@/components/theme/QuietButton';
import { TextButton } from '@/components/theme/TextButton';
import { ExerciseThumbnail } from '@/components/workout/session/ExerciseHeader';
import { SET_TABLE_COLUMNS } from '@/components/workout/session/setTableLayout';
import type { Units } from '@/constants/settings';
import type Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useDurationLabel } from '@/hooks/useDurationLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { RoutineExercise } from '@/utils/routineExercises';
import {
  addSet,
  isInvalidField,
  type RoutineSetField,
  type RoutineSetRow,
  setNumbers,
  settleField,
  typeReps,
  typeWeight,
} from '@/utils/routineSets';
import { isPlated } from '@/utils/skin';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

const ROW_HEIGHT = 44;
const WEIGHT_WIDTH = 72;

export function RoutineExerciseCard({
  exercise,
  model,
  units,
  restSeconds,
  ruleSummary,
  group,
  onRows,
  onReorder,
  onMenu,
  onNotes,
  onRest,
  onRule,
  onSetMenu,
}: {
  exercise: RoutineExercise;
  model?: Exercise;
  units: Units;
  restSeconds: number;
  ruleSummary?: string;
  group?: { position: GroupPosition; color: string };
  onRows: (update: (rows: RoutineSetRow[]) => RoutineSetRow[]) => void;
  onReorder: () => void;
  onMenu: () => void;
  onNotes: () => void;
  onRest: () => void;
  onRule: () => void;
  onSetMenu: (index: number) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const durationLabel = useDurationLabel();
  const { locale, formatInteger } = useFormatAppNumber();
  const plated = isPlated(theme.skin);
  const weightUnit = t(getWeightUnitI18nKey(units));
  const numbers = setNumbers(exercise.setRows);
  const { isBodyweight, key } = exercise;

  const weightText = (row: RoutineSetRow) => {
    if (row.weightText !== undefined) {
      return row.weightText;
    }

    if (isBodyweight && row.weightKg === 0) {
      return '';
    }

    return new Intl.NumberFormat(locale, {
      useGrouping: false,
      maximumFractionDigits: 2,
    }).format(kgToDisplay(row.weightKg, units));
  };

  const heading = (text: string, width: number) => (
    <Text
      className="text-center text-xs font-semibold text-text-tertiary"
      style={{ width }}
      numberOfLines={1}
    >
      {text.toLocaleUpperCase(locale)}
    </Text>
  );

  const settle = (index: number, field: RoutineSetField) =>
    onRows((rows) => settleField(rows, index, field, isBodyweight));

  const roundTop = group?.position === 'first' || group?.position === 'only';
  const roundBottom = group?.position === 'last' || group?.position === 'only';

  return (
    <SkinBox className={plated ? 'mx-3 py-3' : 'pb-1 pt-4'} testID={`routine-exercise-${key}`}>
      {group && group.position !== 'none' ? (
        <View
          pointerEvents="none"
          testID={`routine-superset-${key}`}
          className={`absolute left-0 w-1 ${roundTop ? 'rounded-t-full' : ''} ${roundBottom ? 'rounded-b-full' : ''}`}
          style={{
            top: roundTop ? theme.spacing.padding.sm : 0,
            bottom: roundBottom ? theme.spacing.padding.sm : 0,
            backgroundColor: group.color,
          }}
        />
      ) : null}

      <View className="flex-row items-center gap-3 pl-4 pr-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={exercise.name}
          onLongPress={onReorder}
          className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-70"
          testID={`routine-name-${key}`}
        >
          {model ? (
            <ExerciseThumbnail exercise={model} size={44} round />
          ) : (
            <View
              className="h-11 w-11 rounded-full"
              style={{ backgroundColor: theme.colors.background.cardElevated }}
            />
          )}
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
          testID={`routine-menu-${key}`}
        />
      </View>

      <View className="px-4">
        <Pressable
          accessibilityRole="button"
          onPress={onNotes}
          className="justify-center pb-1 pt-2 active:opacity-70"
          style={{ minHeight: 34 }}
          testID={`routine-notes-${key}`}
        >
          <Text
            className={`text-sm font-medium ${exercise.notes ? 'text-text-primary' : 'text-text-tertiary'}`}
          >
            {exercise.notes || t('trainingFlow.notesPlaceholder')}
          </Text>
        </Pressable>
        <View className="-mt-1 items-start">
          <TextButton
            icon={Timer}
            tone="muted"
            label={t('trainingFlow.restValue', { duration: durationLabel(restSeconds) })}
            onPress={onRest}
            testID={`routine-rest-${key}`}
          />
          {ruleSummary ? (
            <TextButton label={ruleSummary} onPress={onRule} testID={`routine-rule-${key}`} />
          ) : null}
        </View>
      </View>

      <View
        className="flex-row items-center gap-1 px-3"
        style={{ minHeight: 28 }}
        accessibilityElementsHidden
      >
        {heading(t('trainingFlow.columns.set'), SET_TABLE_COLUMNS.set)}
        <View className="flex-1" />
        {heading(weightUnit, WEIGHT_WIDTH)}
        {heading(t('trainingFlow.columns.reps'), SET_TABLE_COLUMNS.reps)}
      </View>

      {exercise.setRows.map((row, index) => {
        const number = numbers[index];
        const setName =
          number === null
            ? t('workoutSession.warmup.badge')
            : t('trainingFlow.setLabel', { number: formatInteger(number) });

        return (
          <View
            key={index}
            className="flex-row items-center gap-1 px-3"
            style={{ minHeight: ROW_HEIGHT }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('trainingFlow.exerciseMenu.open', { name: setName })}
              onPress={() => onSetMenu(index)}
              className="items-center justify-center active:opacity-70"
              style={{ width: SET_TABLE_COLUMNS.set, minHeight: ROW_HEIGHT }}
              hitSlop={{ left: 12 }}
              testID={`routine-set-${key}-${index}`}
            >
              <Text
                className={`text-base font-semibold tabular-nums ${number === null ? 'text-status-warning' : 'text-text-primary'}`}
                style={displayFont}
              >
                {number === null
                  ? t('trainingFlow.warmupShort')
                  : formatInteger(number, { useGrouping: false })}
              </Text>
            </Pressable>
            <View className="flex-1" />
            <NumericTextField
              size="cell"
              width={WEIGHT_WIDTH}
              accessibilityLabel={`${setName}, ${t('workoutSession.weight')}`}
              testID={`routine-weight-${key}-${index}`}
              value={weightText(row)}
              placeholder={isBodyweight ? '0' : undefined}
              onChangeText={(text) =>
                onRows((rows) =>
                  typeWeight(rows, index, text, (value) => displayToKg(value, units), isBodyweight)
                )
              }
              onBlur={() => settle(index, 'weight')}
              invalid={isInvalidField(row, 'weight', isBodyweight)}
              surface={plated}
            />
            <NumericTextField
              size="cell"
              width={SET_TABLE_COLUMNS.reps}
              integer
              accessibilityLabel={`${setName}, ${t('workoutSession.reps')}`}
              testID={`routine-reps-${key}-${index}`}
              value={row.repsText ?? String(row.reps)}
              onChangeText={(text) => onRows((rows) => typeReps(rows, index, text))}
              onBlur={() => settle(index, 'reps')}
              invalid={isInvalidField(row, 'reps', isBodyweight)}
              surface={plated}
            />
          </View>
        );
      })}

      <View className="px-4 pb-1 pt-2">
        {plated ? (
          <ListAddButton
            label={t('trainingFlow.addSet')}
            onPress={() => onRows(addSet)}
            testID={`routine-add-set-${key}`}
          />
        ) : (
          <QuietButton
            label={t('trainingFlow.addSet')}
            icon={Plus}
            fullWidth
            onPress={() => onRows(addSet)}
            testID={`routine-add-set-${key}`}
          />
        )}
      </View>
    </SkinBox>
  );
}
