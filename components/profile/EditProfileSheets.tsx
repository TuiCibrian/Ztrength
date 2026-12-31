import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvatarSelector } from '@/components/AvatarSelector';
import { BottomPopUp } from '@/components/BottomPopUp';
import { Button } from '@/components/theme/Button';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { TextInput } from '@/components/theme/TextInput';
import type { Units } from '@/constants/settings';
import { useTheme } from '@/hooks/useTheme';
import type { AvatarColor } from '@/types/AvatarColor';
import type { AvatarIcon } from '@/types/AvatarIcon';
import { getAvatarIcon } from '@/utils/avatarUtils';
import { bodyRangeText, readBodyText } from '@/utils/bodyLimits';
import { cmToDisplay } from '@/utils/unitConversion';

const AVATAR_ICONS = [
  'person',
  'fitness_center',
  'sports',
  'directions_run',
  'monitoring',
  'bolt',
  'emoji_events',
  'heart',
  'flame',
  'meditation',
] as const;

export type Choice = { value: string; label: string };

type ChoiceSheetProps = {
  title: string;
  options: Choice[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
};

export function ChoiceSheet({ title, options, value, onSelect, onClose }: ChoiceSheetProps) {
  const theme = useTheme();

  return (
    <BottomPopUp visible title={title} onClose={onClose}>
      <View
        style={{
          marginHorizontal: -theme.spacing.padding.xl,
          marginTop: -theme.spacing.padding.md,
        }}
      >
        <ListGroup flush>
          {options.map((option) => (
            <ListRow
              key={option.value}
              variant="grouped"
              title={option.label}
              selected={option.value === value}
              testID={`edit-profile-option-${option.value}`}
              onPress={() => {
                onSelect(option.value);
                onClose();
              }}
            />
          ))}
        </ListGroup>
      </View>
    </BottomPopUp>
  );
}

function AcceptButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const { t } = useTranslation();

  return (
    <Button
      label={t('editProfile.done')}
      variant="gradientCta"
      size="md"
      width="full"
      disabled={disabled}
      onPress={onPress}
      testID="edit-profile-sheet-done"
    />
  );
}

type NameSheetProps = {
  value: string;
  onAccept: (name: string) => void;
  onClose: () => void;
};

export function NameSheet({ value, onAccept, onClose }: NameSheetProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const name = text.trim();

  return (
    <BottomPopUp
      visible
      title={t('editProfile.name')}
      onClose={onClose}
      footer={
        <AcceptButton
          disabled={!name}
          onPress={() => {
            onAccept(name);
            onClose();
          }}
        />
      }
    >
      <TextInput
        label={t('editProfile.name')}
        value={text}
        onChangeText={setText}
        placeholder={t('editPersonalInfo.fullNamePlaceholder')}
      />
    </BottomPopUp>
  );
}

type HeightSheetProps = {
  heightCm: number | null;
  units: Units;
  onAccept: (display: number) => void;
  onClose: () => void;
};

export function HeightSheet({ heightCm, units, onAccept, onClose }: HeightSheetProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(
    heightCm === null ? '' : String(Math.round(cmToDisplay(heightCm, units)))
  );
  const [submitted, setSubmitted] = useState(false);
  const isValid = readBodyText('height', text, units) !== null;

  return (
    <BottomPopUp
      visible
      title={t('editFitnessDetails.height')}
      onClose={onClose}
      footer={
        <AcceptButton
          onPress={() => {
            if (!isValid) {
              setSubmitted(true);

              return;
            }

            onAccept(Math.round(Number(text.trim().replace(',', '.'))));
            onClose();
          }}
        />
      }
    >
      <TextInput
        label={t('editFitnessDetails.height')}
        value={text}
        onChangeText={setText}
        keyboardType="numeric"
        error={submitted && !isValid ? bodyRangeText(t, 'height', units) : undefined}
      />
    </BottomPopUp>
  );
}

type IconSheetProps = {
  icon: AvatarIcon;
  color: AvatarColor;
  onChoose: (patch: { avatarIcon?: AvatarIcon; avatarColor?: AvatarColor }) => void;
  onClose: () => void;
};

export function IconSheet({ icon, color, onChoose, onClose }: IconSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomPopUp
      visible
      title={t('editProfile.useIcon')}
      onClose={onClose}
      footer={<AcceptButton onPress={onClose} />}
    >
      <AvatarSelector
        selectedAvatar={icon}
        selectedColor={color}
        onAvatarSelect={(avatarIcon) => onChoose({ avatarIcon, avatarColor: color })}
        onColorSelect={(avatarColor) => onChoose({ avatarIcon: icon, avatarColor })}
        label={t('editPersonalInfo.chooseAvatar')}
        avatarOptions={AVATAR_ICONS.map((name) => ({
          icon: name,
          component: getAvatarIcon(name),
        }))}
      />
    </BottomPopUp>
  );
}
