import {
  Archive,
  ArchiveRestore,
  Copy,
  Eye,
  FolderInput,
  FolderPlus,
  Pencil,
  Play,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';

import { BottomPopUpMenu, BottomPopUpMenuItem } from './BottomPopUpMenu';

type WorkoutDetailsMenuProps = {
  visible: boolean;
  onClose: () => void;
  workoutName: string;
  nestedModals?: ReactNode;
  onStart?: () => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onShare?: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  onDelete?: () => void;
  onPreview?: () => void;
  onAddToPlan?: () => void;
  onMoveToFolder?: () => void;
};

export function WorkoutDetailsMenu({
  visible,
  onClose,
  workoutName,
  nestedModals,
  onStart,
  onEdit,
  onDuplicate,
  onShare,
  onArchive,
  onUnarchive,
  onDelete,
  onPreview,
  onAddToPlan,
  onMoveToFolder,
}: WorkoutDetailsMenuProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  let archiveItem: BottomPopUpMenuItem | null = null;
  if (onUnarchive) {
    archiveItem = {
      icon: ArchiveRestore,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.unarchive'),
      description: t('workoutDetails.unarchiveDescription'),
      onPress: () => onUnarchive(),
    };
  } else if (onArchive) {
    archiveItem = {
      icon: Archive,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.archive'),
      description: t('workoutDetails.archiveDescription'),
      onPress: () => onArchive(),
    };
  }

  const items: BottomPopUpMenuItem[] = [
    ...(onStart
      ? [
          {
            icon: Play,
            iconColor: theme.colors.text.primary,
            title: t('startWorkout.start'),
            description: t('workoutDetails.startDescription'),
            testID: 'workout-details-start',
            onPress: () => onStart(),
          },
        ]
      : []),
    {
      icon: Eye,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.preview'),
      description: t('workoutDetails.previewDescription'),
      onPress: () => onPreview?.(),
    },
    {
      icon: Pencil,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.edit'),
      description: t('workoutDetails.editDescription'),
      onPress: () => onEdit?.(),
    },
    {
      icon: Copy,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.duplicate'),
      description: t('workoutDetails.duplicateDescription'),
      onPress: () => onDuplicate?.(),
    },
    {
      icon: FolderPlus,
      iconColor: theme.colors.text.primary,
      title: t('workouts.plans.addToPlan'),
      description: t('workouts.plans.addToPlanDescription'),
      onPress: () => onAddToPlan?.(),
    },
    ...(onMoveToFolder
      ? [
          {
            icon: FolderInput,
            iconColor: theme.colors.text.primary,
            title: t('workouts.folders.moveToFolder'),
            description: t('workouts.folders.moveToFolderDescription'),
            testID: 'workout-details-move-to-folder',
            keepOpenOnPress: true,
            onPress: () => onMoveToFolder(),
          },
        ]
      : []),
    {
      icon: Share2,
      iconColor: theme.colors.text.primary,
      title: t('workoutDetails.share'),
      description: t('workoutDetails.shareDescription'),
      onPress: () => onShare?.(),
    },
    ...(archiveItem ? [archiveItem] : []),
    {
      icon: Trash2,
      iconColor: theme.colors.status.error,
      title: t('workoutDetails.delete'),
      description: t('workoutDetails.deleteDescription'),
      titleColor: theme.colors.status.error,
      onPress: () => onDelete?.(),
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={workoutName}
      subtitle={t('workoutDetails.subtitle')}
      items={items}
      nestedModals={nestedModals}
    />
  );
}
