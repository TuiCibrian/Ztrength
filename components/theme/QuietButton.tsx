import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { Button } from '@/components/theme/Button';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, isRelief } from '@/utils/skin';

type QuietButtonProps = {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  ground?: 'page' | 'bar';
  tone?: 'neutral' | 'danger';
  fullWidth?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function QuietButton({
  label,
  onPress,
  icon: Icon,
  ground = 'page',
  tone = 'neutral',
  fullWidth = false,
  disabled = false,
  accessibilityLabel,
  testID,
}: QuietButtonProps) {
  const theme = useTheme();
  const { skin } = theme;

  if (isPlated(skin)) {
    return (
      <Button
        label={label}
        icon={Icon}
        size="sm"
        variant={tone === 'danger' ? 'roseOutline' : 'secondary'}
        width={fullWidth ? 'full' : 'auto'}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        testID={testID}
      />
    );
  }

  const ink = tone === 'danger' ? theme.colors.status.error : theme.colors.text.primary;
  const flatFill =
    ground === 'bar' ? theme.colors.background.ink10 : theme.colors.background.cardElevated;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={2}
      testID={testID}
      className={`flex-row items-center justify-center gap-2 rounded-control px-3 py-2 active:opacity-70 ${fullWidth ? 'w-full' : ''}`}
      style={{
        minHeight: 40,
        backgroundColor: isRelief(skin) ? skin.relief.quiet[ground] : flatFill,
        opacity: disabled ? theme.colors.opacity.medium : undefined,
      }}
    >
      {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
      <Text
        className="shrink text-center text-sm font-semibold tabular-nums"
        style={{ color: ink }}
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
      >
        {label}
      </Text>
    </Pressable>
  );
}
