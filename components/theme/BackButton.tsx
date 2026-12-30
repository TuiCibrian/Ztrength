import { ArrowLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';
import { raisesControls } from '@/utils/skin';

import { IconButton } from './IconButton';

type BackButtonProps = { onPress: () => void; testID?: string; accessibilityLabel?: string };

export function BackButton({ onPress, testID, accessibilityLabel }: BackButtonProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <IconButton
      icon={ArrowLeft}
      variant={raisesControls(theme.skin) ? 'filled' : 'ghost'}
      accessibilityLabel={accessibilityLabel ?? t('common.back')}
      onPress={onPress}
      testID={testID}
    />
  );
}
