import { Pin, StickyNote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';

export type SessionNote = { kind: 'pinned' | 'session'; text: string };

export function ExerciseNotes({ notes, onPress }: { notes: SessionNote[]; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!notes.length) {
    return null;
  }

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={t('workoutSession.notes.edit')}
      onPress={onPress}
      className="gap-1 rounded-control bg-bg-tint p-3"
    >
      {notes.map((note) => {
        const Icon = note.kind === 'pinned' ? Pin : StickyNote;
        return (
          <View key={`${note.kind}:${note.text}`} className="flex-row items-start gap-2">
            <View className="pt-0.5">
              <Icon size={theme.iconSize.xs} color={theme.colors.text.tertiary} />
            </View>
            <Text className="flex-1 text-sm text-text-secondary" numberOfLines={3}>
              {note.text}
            </Text>
          </View>
        );
      })}
    </SkinPressable>
  );
}

export function InlineExerciseNotes({
  notes,
  onPress,
}: {
  notes: SessionNote[];
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        notes.length
          ? `${t('workoutSession.notes.edit')}, ${notes.map((note) => note.text).join(', ')}`
          : t('workoutSession.notes.add')
      }
      onPress={onPress}
      hitSlop={{ top: 6 }}
      className="gap-1 pb-1 pt-2 active:opacity-70"
      style={{ minHeight: 34 }}
      testID="exercise-notes"
    >
      {notes.length ? (
        notes.map((note) => (
          <View key={`${note.kind}:${note.text}`} className="flex-row items-start gap-2">
            {note.kind === 'pinned' ? (
              <View className="pt-1">
                <Pin size={theme.iconSize.xs} color={theme.colors.text.tertiary} />
              </View>
            ) : null}
            <Text className="min-w-0 flex-1 text-sm font-medium text-text-primary">
              {note.text}
            </Text>
          </View>
        ))
      ) : (
        <Text className="text-sm font-medium text-text-tertiary">
          {t('trainingFlow.notesPlaceholder')}
        </Text>
      )}
    </Pressable>
  );
}
