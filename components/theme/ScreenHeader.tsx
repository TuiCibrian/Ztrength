import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import type { AppLockArea, NavItemKey } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useNavigationItems } from '@/hooks/useNavigationItems';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { BackButton } from './BackButton';
import { navigateBack, resolveScreenHeaderForm } from './screenHeaderForm';
import { TextButton } from './TextButton';

type ScreenHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  destination?: NavItemKey;
  actions?: ReactNode;
  center?: ReactNode;
  leading?: { label: string; onPress: () => void; testID?: string };
  lockArea?: AppLockArea | readonly AppLockArea[];
  testID?: string;
};

export function ScreenHeader({
  title,
  subtitle: subtitleProp,
  destination,
  actions: actionsProp,
  center: centerProp,
  leading: leadingProp,
  lockArea,
  testID,
}: ScreenHeaderProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const displayFont = useDisplayFont();
  const router = useRouter();
  const { rawSlots } = useNavigationItems();
  const { isLocked } = useAppLock();
  const form = resolveScreenHeaderForm(destination, rawSlots);
  const pushed = form === 'pushed';
  const lockedAreas: readonly AppLockArea[] =
    typeof lockArea === 'string' ? [lockArea] : (lockArea ?? []);
  const locked = lockedAreas.some((area) => isLocked(area));
  const subtitle = locked ? null : subtitleProp;
  const actions = locked ? null : actionsProp;
  const center = locked ? null : centerProp;
  const leading = locked ? undefined : leadingProp;

  const titleText = (
    <Text
      accessibilityRole="header"
      numberOfLines={1}
      maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
      className={`max-w-[45%] shrink text-center text-lg font-semibold`}
      style={[{ color: theme.colors.text.primary }, plated ? displayFont : null]}
    >
      {title}
    </Text>
  );

  const leadingButton = leading ? (
    <TextButton
      label={leading.label}
      onPress={leading.onPress}
      tone="inherit"
      testID={leading.testID}
    />
  ) : null;

  return (
    <View
      className={`min-h-14 flex-row items-center gap-2 bg-bg-primary py-2 ${plated ? '' : 'border-b border-border-light'} ${pushed ? 'pl-2 pr-4' : 'px-4'}`}
      style={
        plated
          ? {
              borderBottomColor: skin.tones.dark.outline,
              borderBottomWidth: skin.outline.regular,
            }
          : undefined
      }
      testID={testID}
    >
      {leading && !pushed ? (
        <>
          <View className="min-w-0 flex-1 flex-row items-center">{leadingButton}</View>
          {titleText}
          <View className="flex-1 flex-row items-center justify-end gap-1">{actions}</View>
        </>
      ) : (
        <>
          {pushed ? (
            <BackButton onPress={() => navigateBack(router)} testID="screen-header-back" />
          ) : null}
          {center ? (
            <>
              <Text accessibilityRole="header" className="absolute h-px w-px opacity-0">
                {title}
              </Text>
              <View className="min-w-0 flex-1">{center}</View>
            </>
          ) : (
            <View className="min-w-0 flex-1 py-1">
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
                className={pushed ? 'text-lg font-semibold' : 'text-2xl font-bold'}
                style={[{ color: theme.colors.text.primary }, plated ? displayFont : null]}
              >
                {title}
              </Text>
              {typeof subtitle === 'string' ? (
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
                  className="mt-0.5 text-sm text-text-secondary"
                >
                  {subtitle}
                </Text>
              ) : (
                subtitle
              )}
            </View>
          )}
          {leadingButton || actions ? (
            <View className="flex-row items-center gap-2">
              {leadingButton}
              {actions}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}
