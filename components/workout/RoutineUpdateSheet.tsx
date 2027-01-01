import type { TFunction } from 'i18next';
import { ArrowLeftRight, type LucideIcon, Minus, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { Button } from '@/components/theme/Button';
import { useTheme } from '@/hooks/useTheme';
import type { RoutineDiffChange } from '@/utils/routineDiff';

type RoutineUpdateSheetProps = {
  visible: boolean;
  templateName: string;
  changes: readonly RoutineDiffChange[];
  exerciseNames: Record<string, string>;
  isUpdating?: boolean;
  onUpdate: () => void | Promise<void>;
  onLeave: () => void;
};

function setTypeLabel(type: string, t: TFunction): string {
  const key = `routineEditor.routineUpdate.setTypes.${type}`;
  const label = t(key);
  return label === key ? type : label;
}

export function describeRoutineChange(
  change: RoutineDiffChange,
  t: TFunction,
  exerciseNames: Record<string, string>
): string {
  const exercise = 'exerciseId' in change ? exerciseNames[change.exerciseId] || '' : '';
  switch (change.kind) {
    case 'exerciseAdded':
      return t('routineEditor.routineUpdate.changes.exerciseAdded', { exercise });
    case 'exerciseRemoved':
      return t('routineEditor.routineUpdate.changes.exerciseRemoved', { exercise });
    case 'setsAdded':
      return t('routineEditor.routineUpdate.changes.setsAdded', {
        count: change.count,
        exercise,
      });
    case 'setsRemoved':
      return t('routineEditor.routineUpdate.changes.setsRemoved', {
        count: change.count,
        exercise,
      });
    case 'orderChanged':
      return t('routineEditor.routineUpdate.changes.orderChanged');
    case 'setTypeChanged':
      return t('routineEditor.routineUpdate.changes.setTypeChanged', {
        exercise,
        set: change.setNumber,
        from: setTypeLabel(change.from, t),
        to: setTypeLabel(change.to, t),
      });
  }
}

function changeIcon(change: RoutineDiffChange): LucideIcon {
  switch (change.kind) {
    case 'exerciseAdded':
    case 'setsAdded':
      return Plus;
    case 'exerciseRemoved':
    case 'setsRemoved':
      return Minus;
    case 'setTypeChanged':
    case 'orderChanged':
      return ArrowLeftRight;
  }
}

export function RoutineUpdateSheet({
  visible,
  templateName,
  changes,
  exerciseNames,
  isUpdating = false,
  onUpdate,
  onLeave,
}: RoutineUpdateSheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <BottomPopUp
      visible={visible}
      title={t('routineEditor.routineUpdate.title', { name: templateName })}
      subtitle={t('routineEditor.routineUpdate.subtitle')}
      footer={
        <View className="gap-3 pb-2">
          <Button
            label={
              isUpdating
                ? t('routineEditor.routineUpdate.updating')
                : t('routineEditor.routineUpdate.update')
            }
            variant="accent"
            size="md"
            width="full"
            loading={isUpdating}
            disabled={isUpdating}
            onPress={() => void onUpdate()}
            testID="routine-update-confirm"
          />
          <Button
            label={t('routineEditor.routineUpdate.keep')}
            variant="secondary"
            size="md"
            width="full"
            disabled={isUpdating}
            onPress={onLeave}
            testID="routine-update-leave"
          />
        </View>
      }
    >
      <View className="gap-3" testID="routine-update-changes">
        {changes.map((change, index) => {
          const Icon = changeIcon(change);
          return (
            <View key={index} className="flex-row items-center gap-3">
              <Icon
                size={theme.iconSize.md}
                color={theme.colors.text.secondary}
                {...DECORATIVE_SVG_PROPS}
              />
              <Text className="min-w-0 flex-1 text-base leading-relaxed text-text-primary">
                {describeRoutineChange(change, t, exerciseNames)}
              </Text>
            </View>
          );
        })}
      </View>
    </BottomPopUp>
  );
}
