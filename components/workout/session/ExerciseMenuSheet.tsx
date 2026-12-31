import {
  ArrowUpDown,
  CircleHelp,
  Disc,
  Flame,
  Repeat,
  StickyNote,
  Trash2,
  Undo2,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';

import type { SessionExerciseAction } from './ExerciseHeader';

export type ExerciseMenuAction =
  SessionExerciseAction | 'guidance' | 'plates' | 'revert' | 'reorder' | 'remove';

export function ExerciseMenuSheet({
  name,
  warmup,
  canSwap,
  canRevert,
  hasPlates,
  onAction,
  onClose,
}: {
  name: string;
  warmup: 'add' | 'remove' | null;
  canSwap: boolean;
  canRevert: boolean;
  hasPlates: boolean;
  onAction: (action: ExerciseMenuAction) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const item = (
    action: ExerciseMenuAction,
    title: string,
    icon: BottomPopUpMenuItem['icon']
  ): BottomPopUpMenuItem => ({
    icon,
    title,
    testID: `exercise-menu-${action}`,
    onPress: () => onAction(action),
  });

  const items = [
    item('guidance', t('trainingFlow.exerciseMenu.why'), CircleHelp),
    ...(canRevert ? [item('revert', t('workoutSession.adjustment.usePlan'), Undo2)] : []),
    ...(warmup
      ? [
          item(
            'warmup',
            t(
              warmup === 'add'
                ? 'trainingFlow.exerciseMenu.addWarmup'
                : 'trainingFlow.removeWarmups'
            ),
            Flame
          ),
        ]
      : []),
    ...(canSwap ? [item('swap', t('trainingFlow.exerciseMenu.swap'), Repeat)] : []),
    item('notes', t('trainingFlow.actions.notes'), StickyNote),
    ...(hasPlates ? [item('plates', t('trainingFlow.exerciseMenu.plates'), Disc)] : []),
    item('reorder', t('reorderExercises.menuReorder'), ArrowUpDown),
    {
      ...item('remove', t('reorderExercises.menuRemove'), Trash2),
      iconColor: theme.colors.status.error,
    },
  ];

  return <BottomPopUpMenu visible onClose={onClose} title={name} items={items} />;
}
