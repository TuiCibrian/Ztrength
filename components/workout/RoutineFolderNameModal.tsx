import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FormFooter } from '@/components/theme/FormFooter';
import { TextInput } from '@/components/theme/TextInput';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';

type RoutineFolderNameModalProps = {
  visible: boolean;
  mode: 'create' | 'rename';
  initialName: string;
  onClose: () => void;
  onSave: (name: string) => Promise<boolean>;
};

export function RoutineFolderNameModal({
  visible,
  mode,
  initialName,
  onClose,
  onSave,
}: RoutineFolderNameModalProps) {
  const { t } = useTranslation();
  const nested = useCloseAfterNestedModals(onClose);
  const [name, setName] = useKeyedState<string>(
    (previous) => (previous === undefined || visible ? initialName : previous.value),
    [visible, initialName, mode]
  );
  const [error, setError] = useKeyedState<string | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible, initialName, mode]
  );
  const [isSaving, setIsSaving] = useState(false);
  const guard = useDiscardGuard({
    visible,
    isDirty: name !== initialName,
    onDiscard: nested.closeAfterNested,
  });

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('workouts.folders.nameRequired');
      return;
    }

    if (isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      if (await onSave(trimmed)) {
        nested.closeAfterNested();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={guard.requestClose}
      title={
        mode === 'rename'
          ? t('workouts.manageFolderData.editFolder')
          : t('workouts.manageFolderData.createFolder')
      }
      footer={
        <FormFooter
          label={mode === 'rename' ? t('common.save') : t('workouts.folders.create')}
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving}
          testID="folder-name-save"
        />
      }
    >
      <View className="gap-4 pb-4">
        <TextInput
          label={t('common.name')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (error) {
              setError(null);
            }
          }}
          error={error ? t(error) : undefined}
          required
          autoCapitalize="words"
          selectTextOnFocus
        />
      </View>
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </BottomPopUp>
  );
}
