import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { TextInput } from '@/components/theme/TextInput';
import { MAX_NOTE_LENGTH } from '@/utils/noteText';

export function RoutineNotesSheet({
  exerciseName,
  initialNote,
  onSave,
  onClose,
}: {
  exerciseName: string;
  initialNote: string;
  onSave: (note: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [note, setNote] = useState(initialNote);

  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('routineEditor.menu.notes')}
      subtitle={exerciseName}
      footer={
        <Button
          label={t('trainingFlow.done')}
          width="full"
          onPress={() => {
            onSave(note);
            onClose();
          }}
          testID="routine-notes-done"
        />
      }
    >
      <View className="pb-4">
        <TextInput
          label={t('routineEditor.menu.notes')}
          value={note}
          onChangeText={(text) => setNote(text.slice(0, MAX_NOTE_LENGTH))}
          placeholder={t('trainingFlow.notesPlaceholder')}
          multiline
          numberOfLines={3}
          selectTextOnFocus={false}
        />
      </View>
    </BottomPopUp>
  );
}
