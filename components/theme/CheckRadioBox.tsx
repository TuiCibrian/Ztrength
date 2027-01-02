import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { toggleHaptic } from '@/utils/feedbackHaptics';
import { isPlated } from '@/utils/skin';

type TestToggleProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  type?: 'checkbox' | 'radio';
};

export type CheckBoxIndicatorProps = {
  checked: boolean;
  type?: 'checkbox' | 'radio';
  size?: 'sm' | 'md';
  accentFlat?: boolean;
  checkedTone?: 'accent' | 'success';
};

export function CheckBoxIndicator({
  checked,
  type = 'checkbox',
  size = 'md',
  accentFlat = false,
  checkedTone = 'accent',
}: CheckBoxIndicatorProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const successFill = checkedTone === 'success' && checked;
  let indicatorColor = plated ? skin.tones.primary.ink : theme.colors.accent.primary;
  if (successFill) {
    indicatorColor = theme.colors.text.onAccent;
  }

  const sizeClass = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  let radiusClass = 'rounded-tag';
  let radiusToken = theme.borderRadius.tag;
  if (type === 'radio') {
    radiusClass = 'rounded-full';
    radiusToken = theme.borderRadius.full;
  } else if (size === 'sm') {
    radiusClass = 'rounded-inner';
    radiusToken = theme.borderRadius.inner;
  }

  let indicator = null;
  if (checked && type === 'checkbox') {
    indicator = <Check size={theme.iconSize.sm} color={indicatorColor} />;
  } else if (checked) {
    indicator = (
      <View className="h-3 w-3 rounded-full" style={{ backgroundColor: indicatorColor }} />
    );
  }

  if (successFill) {
    return (
      <View
        className={`${sizeClass} items-center justify-center ${radiusClass}`}
        style={{ backgroundColor: theme.colors.status.green }}
        testID="checkbox-indicator-success"
      >
        {indicator}
      </View>
    );
  }

  if (plated) {
    return (
      <SkinSurface
        tone={checked ? 'primary' : 'dark'}
        plate="none"
        outline="regular"
        tier="rect"
        radius={radiusToken}
        className={sizeClass}
        faceClassName="items-center justify-center"
      >
        {indicator}
      </SkinSurface>
    );
  }

  return (
    <View
      className={`${sizeClass} items-center justify-center border ${
        accentFlat ? '' : 'border-ink/20 bg-bg-card'
      } ${radiusClass}`}
      style={
        accentFlat
          ? {
              borderColor: checked ? theme.colors.accent.primary : theme.colors.background.ink20,
              backgroundColor: checked ? theme.colors.accent.primary10 : 'transparent',
            }
          : undefined
      }
    >
      {indicator}
    </View>
  );
}

export function CheckRadioBox({
  label,
  description,
  value,
  onValueChange,
  type = 'checkbox',
}: TestToggleProps) {
  return (
    <Pressable
      accessibilityRole={type}
      aria-checked={value}
      className={`flex-row gap-3 active:opacity-90 ${description ? 'items-start' : 'items-center'}`}
      onPress={() => {
        toggleHaptic(!value);
        onValueChange(!value);
      }}
    >
      <CheckBoxIndicator checked={value} type={type} />
      <View className="shrink gap-1">
        <Text className="text-sm font-medium text-text-primary">{label}</Text>
        {description ? <Text className="text-xs text-text-secondary">{description}</Text> : null}
      </View>
    </Pressable>
  );
}
