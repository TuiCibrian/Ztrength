import { Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { useTheme } from '@/hooks/useTheme';
import { setTypeMarkColor } from '@/utils/setTypeMark';
import {
  isWorkoutSetType,
  WORKOUT_SET_TYPE_HINT_KEYS,
  WORKOUT_SET_TYPE_NAME_KEYS,
  WORKOUT_SET_TYPE_SHORT_KEYS,
  WORKOUT_SET_TYPES,
  type WorkoutSetType,
} from '@/utils/workoutSetCompletion';

export function SetTypeSheet({
  title,
  normalMark,
  current,
  busy = false,
  onSelect,
  onDetails,
  onRemove,
  onClose,
}: {
  title: string;
  normalMark: string;
  current?: string | null;
  busy?: boolean;
  onSelect: (type: WorkoutSetType) => void;
  onDetails?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const selected = isWorkoutSetType(current) ? current : 'normal';

  return (
    <BottomPopUp visible onClose={onClose} title={title}>
      <View
        style={{
          marginHorizontal: -theme.spacing.padding.xl,
          marginTop: -theme.spacing.padding.md,
        }}
      >
        <ListGroup flush>
          {WORKOUT_SET_TYPES.map((type) => {
            const mark = type === 'normal' ? normalMark : t(WORKOUT_SET_TYPE_SHORT_KEYS[type]);
            const markColor = setTypeMarkColor(theme, type) ?? theme.colors.text.primary;
            return (
              <ListRow
                key={type}
                variant="grouped"
                leading={
                  <View className="w-5 items-center">
                    <Text
                      className="text-base font-semibold tabular-nums"
                      style={{ color: markColor }}
                      testID={`set-type-mark-${type}`}
                    >
                      {mark}
                    </Text>
                  </View>
                }
                title={t(WORKOUT_SET_TYPE_NAME_KEYS[type])}
                subtitle={t(WORKOUT_SET_TYPE_HINT_KEYS[type])}
                selected={selected === type}
                disabled={busy}
                testID={`set-type-${type}`}
                onPress={() => {
                  onClose();
                  onSelect(type);
                }}
              />
            );
          })}
          {onDetails ? (
            <ListRow
              variant="grouped"
              title={t('trainingFlow.effortAndNote')}
              subtitle={t('trainingFlow.effortAndNoteHint')}
              disabled={busy}
              testID="set-type-details"
              onPress={() => {
                onClose();
                onDetails();
              }}
            />
          ) : null}
          {onRemove ? (
            <ListRow
              variant="grouped"
              icon={Trash2}
              iconColor={theme.colors.status.error}
              titleColor={theme.colors.status.error}
              title={t('trainingFlow.removeSet')}
              disabled={busy}
              testID="set-type-remove"
              onPress={() => {
                onClose();
                onRemove();
              }}
            />
          ) : null}
        </ListGroup>
      </View>
    </BottomPopUp>
  );
}
