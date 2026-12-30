import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useState } from 'react';
import {
  type GestureResponderEvent,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isRelief, type Relief, type ReliefFaceName } from '@/utils/skin';

// Browsers paint a positioned layer over static siblings such as an svg icon or an input.
const BEHIND = Platform.OS === 'web' ? { zIndex: -1 } : null;

const FACE_LOCATIONS = [0, 0.04, 0.5, 1] as const;
const WELL_SHADE_HEIGHT = 5;
const SELECTED_OUTLINE = 2;
const PRESSED_EDGE = 1;

export type ReliefSurfaceName = ReliefFaceName | 'selected';

const HIDDEN_LAYER = {
  pointerEvents: 'none',
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function reliefEdge(relief: Relief, surface: ReliefSurfaceName): number {
  return surface === 'primary' || surface === 'danger' ? relief.edge.strong : relief.edge.regular;
}

export function reliefInk(relief: Relief, surface: ReliefSurfaceName): string {
  return relief.faces[surface === 'selected' ? 'raised' : surface].ink;
}

export function ReliefLayer({
  surface,
  radius,
  pressed = false,
}: {
  surface: ReliefSurfaceName;
  radius: number;
  pressed?: boolean;
}) {
  const { skin } = useTheme();

  if (!isRelief(skin)) {
    return null;
  }

  const { relief } = skin;
  const edge = reliefEdge(relief, surface);

  if (surface === 'selected') {
    return (
      <View
        {...HIDDEN_LAYER}
        style={[
          StyleSheet.absoluteFill,
          BEHIND,
          {
            top: edge - PRESSED_EDGE,
            borderRadius: radius,
            backgroundColor: relief.well.fill,
            borderWidth: SELECTED_OUTLINE,
            borderColor: relief.selected,
          },
        ]}
      />
    );
  }

  const face = relief.faces[surface];
  const sunk = pressed ? edge - PRESSED_EDGE : 0;

  return (
    <View {...HIDDEN_LAYER} style={[StyleSheet.absoluteFill, BEHIND]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { top: edge, borderRadius: radius, backgroundColor: face.edge },
        ]}
      />
      <LinearGradient
        colors={face.stops}
        locations={FACE_LOCATIONS}
        style={[StyleSheet.absoluteFill, { top: sunk, bottom: edge - sunk, borderRadius: radius }]}
      />
    </View>
  );
}

export function ReliefProgress() {
  const { skin } = useTheme();

  return isRelief(skin) ? (
    <LinearGradient
      {...HIDDEN_LAYER}
      colors={skin.relief.progress}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={StyleSheet.absoluteFill}
    />
  ) : null;
}

export function ReliefWell({ radius, outline }: { radius: number; outline?: string }) {
  const { skin } = useTheme();

  if (!isRelief(skin)) {
    return null;
  }

  const { well } = skin.relief;

  return (
    <View
      {...HIDDEN_LAYER}
      style={[
        StyleSheet.absoluteFill,
        BEHIND,
        {
          overflow: 'hidden',
          borderRadius: radius,
          backgroundColor: well.fill,
          borderBottomWidth: 1,
          borderBottomColor: well.rim,
        },
        outline
          ? {
              borderWidth: SELECTED_OUTLINE,
              borderBottomWidth: SELECTED_OUTLINE,
              borderColor: outline,
              borderBottomColor: outline,
            }
          : null,
      ]}
    >
      <LinearGradient
        colors={[well.shade, `${well.shade}00`]}
        style={{ height: WELL_SHADE_HEIGHT }}
      />
    </View>
  );
}

type ReliefPressableProps = Omit<PressableProps, 'style' | 'children'> & {
  surface: ReliefSurfaceName;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function ReliefPressable({
  surface,
  radius,
  style,
  children,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: ReliefPressableProps) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const { skin } = theme;

  if (!isRelief(skin)) {
    throw new Error('ReliefPressable needs a skin with relief');
  }

  const edge = reliefEdge(skin.relief, surface);
  const isSelected = surface === 'selected';
  const sunk = pressed || isSelected ? edge - PRESSED_EDGE : 0;
  const { paddingTop, paddingBottom, paddingVertical, padding } = StyleSheet.flatten(style) ?? {};
  const own = (side: ViewStyle['padding']) => (typeof side === 'number' ? side : 0);
  const top = own(paddingTop ?? paddingVertical ?? padding);
  const bottom = own(paddingBottom ?? paddingVertical ?? padding);

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        {
          borderWidth: 0,
          backgroundColor: 'transparent',
          paddingTop: top + sunk,
          paddingBottom: bottom + (isSelected ? 0 : edge - sunk),
        },
        disabled ? { opacity: theme.colors.opacity.medium } : null,
      ]}
    >
      <ReliefLayer
        surface={surface}
        radius={radius ?? theme.borderRadius.control}
        pressed={pressed}
      />
      {children}
    </Pressable>
  );
}
