import type { LucideIcon } from 'lucide-react-native';
import { useRef, useState } from 'react';
import type { TextInputInstance, ViewStyle } from 'react-native';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { ReliefWell } from '@/components/skin/ReliefSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, isRelief } from '@/utils/skin';

export type NumericTextFieldSize = 'hero' | 'field' | 'cell';

type NumericTextFieldAction = {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
};

type NumericTextFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  size?: NumericTextFieldSize;
  width?: number;
  integer?: boolean;
  time?: boolean;
  action?: NumericTextFieldAction;
  placeholder?: string;
  marked?: boolean;
  invalid?: boolean;
  surface?: boolean;
  editable?: boolean;
  testID?: string;
};

/**
 * A centered, string-valued numeric input. It holds the user's text verbatim — the caller parses
 * it with the locale helpers — so an empty field can mean "not rated" instead of collapsing to 0,
 * which is what the number-valued steppers (`StepperInput`) would do.
 *
 * The placeholder is drawn by this component, never handed to the native input: on Android a
 * centered `TextInput` with a native placeholder put the caret at the far edge of an empty field
 * on first focus, and only moved it to the middle once a digit was typed. It is also hidden while
 * the field is focused, so an empty focused field shows only the caret.
 */
export function NumericTextField({
  value,
  onChangeText,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  size = 'field',
  width,
  integer = false,
  time = false,
  action,
  placeholder,
  marked = false,
  invalid = false,
  surface = size !== 'hero',
  editable = true,
  testID,
}: NumericTextFieldProps) {
  const theme = useTheme();
  const { skin } = theme;
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  const metrics = {
    hero: { fontSize: theme.typography.fontSize['5xl'], minHeight: 64 },
    field: { fontSize: theme.typography.fontSize.xl, minHeight: 48 },
    cell: { fontSize: theme.typography.fontSize.lg, minHeight: 44 },
  }[size];
  const weight =
    size === 'hero' ? theme.typography.fontWeight.bold : theme.typography.fontWeight.semibold;
  const showPlaceholder = placeholder != null && value === '' && !focused;
  const drawn = surface || (focused && size !== 'hero');
  const accent = isPlated(skin) ? skin.tones.primary.fill : theme.colors.accent.primary;

  const Action = action?.icon;
  let keyboardType: 'numbers-and-punctuation' | 'number-pad' | 'decimal-pad' = 'decimal-pad';
  if (time) {
    keyboardType = 'numbers-and-punctuation';
  } else if (integer) {
    keyboardType = 'number-pad';
  }

  let inputMode: 'text' | 'numeric' | 'decimal' = 'decimal';
  if (time) {
    inputMode = 'text';
  } else if (integer) {
    inputMode = 'numeric';
  }

  const field = (
    <View style={{ position: 'relative', width: '100%', justifyContent: 'center' }}>
      <TextInput
        ref={inputRef}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        testID={testID}
        value={value}
        editable={editable}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        inputMode={inputMode}
        // Android's native select-on-focus is unreliable; select explicitly instead, as the theme
        // `TextInput` does.
        selectTextOnFocus={Platform.OS === 'ios'}
        onFocus={() => {
          setFocused(true);
          if (Platform.OS === 'android' && value) {
            inputRef.current?.setSelection(0, value.length);
          }
        }}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        style={{
          minHeight: metrics.minHeight,
          padding: 0,
          paddingRight: action ? 14 : 0,
          color: marked ? accent : theme.colors.text.primary,
          fontSize: metrics.fontSize,
          fontWeight: weight,
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
        }}
      />
      {showPlaceholder ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            style={{
              color: theme.colors.text.tertiary,
              fontSize: metrics.fontSize,
              fontWeight: weight,
              fontVariant: ['tabular-nums'],
            }}
          >
            {placeholder}
          </Text>
        </View>
      ) : null}
      {action && Action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel}
          disabled={action.disabled}
          hitSlop={8}
          onPress={action.onPress}
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: 18,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: action.disabled ? theme.colors.opacity.medium : 1,
          }}
        >
          <Action size={theme.iconSize.xs} color={theme.colors.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );

  if (isPlated(skin)) {
    let faceStyle: ViewStyle = {};
    if (!surface) {
      faceStyle = { backgroundColor: 'transparent', borderWidth: 0 };
    } else if (invalid) {
      faceStyle = { borderColor: theme.colors.status.error, borderWidth: skin.outline.strong };
    } else if (focused) {
      faceStyle = { borderColor: accent, borderWidth: skin.outline.strong };
    }

    return (
      <SkinSurface
        tone="dark"
        plate="none"
        outline={surface ? 'regular' : 'none'}
        tier="rect"
        radius={theme.borderRadius.control}
        style={{ width: width ?? '100%' }}
        faceStyle={[{ minHeight: metrics.minHeight, justifyContent: 'center' }, faceStyle]}
      >
        {field}
      </SkinSurface>
    );
  }

  if (isRelief(skin)) {
    const sunken = drawn || size === 'hero';
    let outline: string | undefined;
    if (invalid) {
      outline = theme.colors.status.error;
    } else if (sunken && focused) {
      outline = skin.relief.selected;
    }

    return (
      <View
        style={{
          width: width ?? '100%',
          minHeight: metrics.minHeight,
          justifyContent: 'center',
        }}
      >
        {sunken || invalid ? (
          <ReliefWell radius={theme.borderRadius.control} outline={outline} />
        ) : null}
        {field}
        {marked && !invalid ? (
          <View
            pointerEvents="none"
            className="absolute bottom-1 h-0.5 w-5 self-center rounded-full bg-accent-primary"
          />
        ) : null}
      </View>
    );
  }

  let borderColor = drawn ? theme.colors.background.ink10 : 'transparent';
  if (invalid) {
    borderColor = theme.colors.status.error;
  } else if (focused && drawn) {
    borderColor = theme.colors.accent.primary;
  }

  let fill = 'transparent';
  if (drawn) {
    fill = size === 'field' ? theme.colors.background.card : theme.colors.background.cardElevated;
  }

  return (
    <View
      style={{
        width: width ?? '100%',
        minHeight: metrics.minHeight,
        justifyContent: 'center',
        borderRadius: theme.borderRadius.control,
        backgroundColor: fill,
        borderWidth: theme.borderWidth.thin,
        borderBottomWidth: theme.borderWidth.medium,
        borderColor,
        borderBottomColor: marked && !invalid ? theme.colors.accent.primary : borderColor,
      }}
    >
      {field}
    </View>
  );
}
