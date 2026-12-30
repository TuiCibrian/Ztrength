import { Text, type TextStyle, View, type ViewStyle } from 'react-native';

import {
  reliefInk,
  ReliefLayer,
  ReliefPressable,
  type ReliefSurfaceName,
} from '@/components/skin/ReliefSurface';
import { renderButtonIcon } from '@/components/theme/buttonIcon';
import {
  BUTTON_WIDTH_CLASSES,
  type ButtonVariant,
  getButtonMetrics,
} from '@/components/theme/buttonMetrics';
import type { SkinButtonProps } from '@/components/theme/SkinButton';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useTheme } from '@/hooks/useTheme';
import { isRelief } from '@/utils/skin';

const BUTTON_SURFACE: Record<ButtonVariant, ReliefSurfaceName> = {
  accent: 'primary',
  gradientCta: 'primary',
  discard: 'danger',
  rose: 'danger',
  outline: 'raised',
  roseOutline: 'raised',
  secondary: 'raised',
  secondaryGradient: 'raised',
};

export function ReliefButton({
  label,
  labelAccessory,
  onPress,
  icon,
  iconBgColor,
  iconColor,
  iconPosition = 'left',
  size = 'md',
  width = 'auto',
  variant = 'accent',
  disabled = false,
  loading = false,
  presentationOnly = false,
  style,
  testID,
  accessibilityLabel,
}: SkinButtonProps) {
  const theme = useTheme();
  const { skin } = theme;

  if (!isRelief(skin)) {
    return null;
  }

  const metrics = getButtonMetrics(theme)[size];
  const surface = BUTTON_SURFACE[variant];
  const isDisabled = disabled || loading;
  const ink =
    variant === 'roseOutline' ? theme.colors.status.error : reliefInk(skin.relief, surface);
  const iconSize = iconBgColor ? theme.iconSize.sm : metrics.iconSize;
  const iconElement = renderButtonIcon(
    icon,
    iconSize,
    surface === 'raised' ? (iconColor ?? ink) : ink,
    iconBgColor,
    loading
  );
  const iconNode =
    iconElement != null ? (
      <View className="shrink-0 items-center justify-center">{iconElement}</View>
    ) : null;

  const accessoryTextStyle: TextStyle = {
    color: ink,
    fontSize: Math.max(theme.typography.fontSize.sm, metrics.fontSize - 2),
    fontWeight: theme.typography.fontWeight.medium,
    opacity: theme.colors.opacity.strong,
  };

  const boxStyle: ViewStyle = {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: iconNode ? metrics.gap : 0,
    justifyContent: 'center',
    minHeight: metrics.minHeight + skin.relief.edge.regular,
    paddingHorizontal: metrics.paddingHorizontal,
    paddingVertical: metrics.paddingVertical,
    ...(width === 'auto' ? { flexShrink: 0 } : null),
    ...style,
  };

  const content = (
    <>
      {iconPosition === 'left' ? iconNode : null}
      <Text
        style={{
          color: ink,
          flexShrink: 1,
          fontSize: metrics.fontSize,
          fontWeight: theme.typography.fontWeight.bold,
          textAlign: 'center',
        }}
        maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
        numberOfLines={2}
        ellipsizeMode="tail"
      >
        {label}
        {labelAccessory ? <Text style={accessoryTextStyle}>{`  ${labelAccessory}`}</Text> : null}
      </Text>
      {iconPosition === 'right' ? iconNode : null}
    </>
  );

  if (presentationOnly) {
    return (
      <View className={BUTTON_WIDTH_CLASSES[width]} style={boxStyle} testID={testID}>
        <ReliefLayer surface={surface} radius={metrics.borderRadius} />
        {content}
      </View>
    );
  }

  return (
    <ReliefPressable
      surface={surface}
      radius={metrics.borderRadius}
      className={BUTTON_WIDTH_CLASSES[width]}
      style={boxStyle}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      testID={testID}
    >
      {content}
    </ReliefPressable>
  );
}
