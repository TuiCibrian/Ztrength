import { List, Plus, RectangleVertical, Settings, Square } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';

type WorkoutOptionsModalProps = {
  visible: boolean;
  onClose: () => void;
  onPreviewWorkout?: () => void;
  onWorkoutSettings?: () => void;
  onEndWorkout?: () => void;
  onAddExercise?: () => void;
  onGuidedView?: () => void;
};

export function WorkoutOptionsModal({
  visible,
  onClose,
  onPreviewWorkout,
  onWorkoutSettings,
  onEndWorkout,
  onAddExercise,
  onGuidedView,
}: WorkoutOptionsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const items = [
    ...(onAddExercise
      ? [
          {
            icon: Plus,
            iconColor: theme.colors.text.primary,
            title: t('freeTraining.addExercise.title'),
            description: t('freeTraining.addExercise.menuDescription'),
            onPress: () => onAddExercise(),
          },
        ]
      : []),
    {
      icon: List,
      iconColor: theme.colors.text.primary,
      title: t('workoutOptions.previewWorkout'),
      description: t('workoutOptions.previewWorkoutDesc'),
      onPress: () => onPreviewWorkout?.(),
    },
    ...(onGuidedView
      ? [
          {
            icon: RectangleVertical,
            iconColor: theme.colors.text.primary,
            title: t('trainingFlow.guidedView.title'),
            description: t('trainingFlow.guidedView.description'),
            onPress: () => onGuidedView(),
          },
        ]
      : []),
    ...(onWorkoutSettings
      ? [
          {
            icon: Settings,
            iconColor: theme.colors.text.primary,
            title: t('workoutOptions.workoutSettings'),
            description: t('workoutOptions.workoutSettingsDesc'),
            onPress: () => onWorkoutSettings?.(),
          },
        ]
      : []),
    {
      icon: Square,
      iconColor: theme.colors.status.error,
      title: t('workoutOptions.endWorkout'),
      description: t('workoutOptions.endWorkoutDesc'),
      titleColor: theme.colors.status.error,
      descriptionColor: theme.colors.status.warning,
      onPress: () => onEndWorkout?.(),
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('workoutOptions.title')}
      items={items}
    />
  );
}
