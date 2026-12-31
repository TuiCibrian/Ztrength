import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { ExerciseThumbnail } from '@/components/workout/session/ExerciseHeader';
import type Exercise from '@/database/models/Exercise';
import { useTheme } from '@/hooks/useTheme';

type AddExerciseRowProps = {
  exercise: Exercise;
  subtitle: string;
  selected: boolean;
  added: boolean;
  onToggle: (id: string) => void;
};

export function AddExerciseRow({
  exercise,
  subtitle,
  selected,
  added,
  onToggle,
}: AddExerciseRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: added }}
      aria-checked={selected}
      disabled={added}
      onPress={() => onToggle(exercise.id)}
      testID={`add-exercises-row-${exercise.id}`}
      className={`min-h-16 flex-row items-center gap-3 border-b border-border-light px-4 py-2 active:opacity-70 ${selected ? 'bg-bg-cardElevated' : ''} ${added ? 'opacity-50' : ''}`}
    >
      {selected ? (
        <View pointerEvents="none" className="absolute bottom-0 left-0 top-0 w-1 bg-text-primary" />
      ) : null}
      <ExerciseThumbnail exercise={exercise} size={44} round />
      <View className="min-w-0 flex-1">
        <Text className="text-base font-semibold text-text-primary">{exercise.name}</Text>
        <Text className="text-sm text-text-secondary">{subtitle}</Text>
      </View>
      {selected ? (
        <View className="h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-primary">
          <Check size={theme.iconSize.sm} color={theme.colors.text.onAccent} strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}
