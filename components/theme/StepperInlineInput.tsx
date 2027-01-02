import { LucideIcon, Minus, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import { Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { layoutStepperRow } from '@/utils/fitText';
import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  sanitizeLocalizedIntegerInput,
  sanitizeLocalizedSignedDecimalInput,
} from '@/utils/localizedDecimalInput';
import { isPlated } from '@/utils/skin';

type StepperInlineInputProps = {
  label: string;
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onChangeValue?: (newValue: number) => void;
  onFocus?: () => void;
  unit?: string;
  icon?: LucideIcon;
  subtitle?: string;
  iconSize?: 'sm' | 'md';
  step?: number;
  maxFractionDigits?: number;
  embedded?: boolean;
};

export function StepperInlineInput({
  label,
  value,
  onIncrement,
  onDecrement,
  onChangeValue,
  onFocus,
  unit,
  icon: Icon,
  subtitle,
  iconSize = 'md',
  step = 1,
  maxFractionDigits = 1,
  embedded = false,
}: StepperInlineInputProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { i18n } = useTranslation();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const decimalSeparator = useMemo(
    () => getDecimalSeparator(i18n.resolvedLanguage ?? i18n.language),
    [i18n.resolvedLanguage, i18n.language]
  );
  const formatValue = useCallback(
    (v: number) => {
      if (maxFractionDigits === 0 || v % 1 === 0) {
        return formatInteger(v, { useGrouping: false });
      }

      return formatDecimal(v, maxFractionDigits);
    },
    [formatDecimal, formatInteger, maxFractionDigits]
  );

  const { skin } = theme;
  const plated = isPlated(skin);
  const primaryInk = plated ? skin.tones.primary.ink : theme.colors.text.onAccent;
  const [editing, setEditing] = useState(false);
  const [inputValue, setInputValue] = useState(() => formatValue(value));
  const inputRef = useRef<TextInputInstance>(null);
  const { width: rowWidth, fontScale, onLayout } = useMeasuredWidth();
  const { stackControl } = layoutStepperRow([label, subtitle ?? ''], rowWidth, {
    fontSize: theme.typography.fontSize.sm,
    controlRoom: theme.size['10'] * 2 + theme.size['4xl'] + theme.spacing.gap.sm * 2,
    iconRoom: Icon ? theme.size[iconSize === 'sm' ? '8' : '10'] + theme.spacing.gap.md : 0,
    gap: theme.spacing.gap.sm,
    fontScale,
  });

  useEffect(() => {
    const subscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        if (editing) {
          inputRef.current?.blur();
        }
      }
    );

    return () => subscription.remove();
  }, [editing]);

  const handleValuePress = () => {
    setInputValue(formatValue(value));
    setEditing(true);
    onFocus?.();
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleInputChange = (text: string) => {
    if (maxFractionDigits === 0) {
      const sanitized = sanitizeLocalizedIntegerInput(text);
      setInputValue(sanitized);
      if (sanitized === '') {
        return;
      }

      const num = parseInt(sanitized, 10);
      if (!Number.isNaN(num) && onChangeValue) {
        onChangeValue(num);
      }

      return;
    }

    const sanitized = sanitizeLocalizedSignedDecimalInput(
      text,
      decimalSeparator,
      maxFractionDigits
    );
    setInputValue(sanitized);
    if (sanitized === '' || sanitized === '-') {
      return;
    }

    const num = parseLocalizedDecimalString(sanitized, decimalSeparator, maxFractionDigits);
    if (onChangeValue) {
      onChangeValue(num);
    }
  };

  const handleInputBlur = () => {
    setEditing(false);
    if (maxFractionDigits === 0) {
      const num = parseInt(inputValue, 10);
      if (!Number.isNaN(num) && onChangeValue) {
        onChangeValue(num);
      } else {
        setInputValue(formatValue(value));
      }

      return;
    }

    if (inputValue.trim() !== '' && inputValue.trim() !== '-' && onChangeValue) {
      const num = parseLocalizedDecimalString(inputValue, decimalSeparator, maxFractionDigits);
      onChangeValue(num);
    } else {
      setInputValue(formatValue(value));
    }
  };

  const handleInputSubmit = () => {
    inputRef.current?.blur();
  };

  const parseCurrent = useCallback(
    (prev: string) =>
      maxFractionDigits === 0
        ? parseInt(prev, 10) || 0
        : parseLocalizedDecimalString(prev, decimalSeparator, maxFractionDigits),
    [decimalSeparator, maxFractionDigits]
  );

  const cardClassName = 'overflow-hidden p-5';
  const controls = (
    <View
      className="flex-shrink-0 flex-row items-center"
      style={{
        gap: theme.spacing.gap.sm,
        alignSelf: stackControl ? 'flex-end' : undefined,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.a11y.decrease')}
        className={
          plated
            ? 'min-w-[40px]'
            : 'h-10 min-w-[40px] items-center justify-center rounded-full border'
        }
        style={
          plated
            ? undefined
            : {
                backgroundColor: theme.colors.accent.primary10,
                borderColor: theme.colors.accent.primary20,
              }
        }
        onPress={() => {
          selectionHaptic();
          if (editing) {
            setInputValue((prev) => formatValue(parseCurrent(prev) - step));
          }

          onDecrement();
        }}
      >
        {plated ? (
          <SkinSurface
            tone="primary"
            plate="none"
            outline="regular"
            tier="rect"
            faceClassName="h-10 items-center justify-center"
          >
            <Minus size={theme.iconSize.lg} color={primaryInk} />
          </SkinSurface>
        ) : (
          <Minus size={theme.iconSize.lg} color={theme.colors.status.brandBright} />
        )}
      </Pressable>
      {editing ? (
        <View className="w-16 items-center">
          <TextInput
            ref={inputRef}
            value={inputValue}
            onChangeText={handleInputChange}
            onBlur={handleInputBlur}
            onSubmitEditing={handleInputSubmit}
            keyboardType={maxFractionDigits === 0 ? 'numeric' : 'decimal-pad'}
            className="p-0 text-center text-xl font-bold text-text-primary"
            style={{
              width: theme.size['4xl'],
              padding: theme.spacing.padding.zero,
              margin: theme.spacing.margin.zero,
              color: theme.colors.text.primary,
            }}
            returnKeyType="done"
            selectTextOnFocus={Platform.OS === 'ios'}
            onFocus={() => {
              onFocus?.();
              if (Platform.OS === 'android') {
                inputRef.current?.setSelection(0, inputValue?.length ?? 0);
              }
            }}
          />
          {unit ? (
            <Text
              className="text-xs text-text-tertiary"
              style={{ fontSize: theme.typography.fontSize.xs }}
            >
              {unit}
            </Text>
          ) : null}
        </View>
      ) : (
        <Pressable onPress={handleValuePress} className="w-16 items-center">
          <Text className="text-xl font-bold text-text-primary">{formatValue(value)}</Text>
          {unit ? (
            <Text
              className="text-xs text-text-tertiary"
              style={{ fontSize: theme.typography.fontSize.xs }}
            >
              {unit}
            </Text>
          ) : null}
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.a11y.increase')}
        className={
          plated
            ? 'min-w-[40px]'
            : 'h-10 min-w-[40px] items-center justify-center rounded-full border'
        }
        style={
          plated
            ? undefined
            : {
                backgroundColor: theme.colors.accent.primary10,
                borderColor: theme.colors.accent.primary20,
              }
        }
        onPress={() => {
          selectionHaptic();
          if (editing) {
            setInputValue((prev) => formatValue(parseCurrent(prev) + step));
          }

          onIncrement();
        }}
      >
        {plated ? (
          <SkinSurface
            tone="primary"
            plate="none"
            outline="regular"
            tier="rect"
            faceClassName="h-10 items-center justify-center"
          >
            <Plus size={theme.iconSize.lg} color={primaryInk} />
          </SkinSurface>
        ) : (
          <Plus size={theme.iconSize.lg} color={theme.colors.status.brandBright} />
        )}
      </Pressable>
    </View>
  );
  const body = (
    <View
      onLayout={onLayout}
      style={{
        flexDirection: stackControl ? 'column' : 'row',
        alignItems: stackControl ? 'stretch' : 'center',
        justifyContent: 'space-between',
        columnGap: theme.spacing.gap.sm,
        rowGap: theme.spacing.gap.md,
      }}
    >
      <View
        className="min-w-0 flex-row items-center"
        style={{
          gap: theme.spacing.gap.md,
          flexGrow: stackControl ? 0 : 1,
          flexShrink: stackControl ? 0 : 1,
        }}
      >
        {Icon ? (
          <View
            className={`${iconSize === 'sm' ? 'h-8 w-8' : 'h-10 w-10'} flex-shrink-0 items-center justify-center rounded-control`}
            style={{ backgroundColor: theme.colors.accent.primary20 }}
          >
            <Icon
              size={iconSize === 'sm' ? theme.iconSize.sm : theme.iconSize.md}
              color={theme.colors.status.brandBright}
            />
          </View>
        ) : null}
        <View className="min-w-0 flex-1">
          <Text
            className={
              embedded
                ? 'text-base font-medium text-text-primary'
                : 'font-semibold text-text-primary'
            }
          >
            {label}
          </Text>
          {subtitle ? <Text className="text-xs text-text-tertiary">{subtitle}</Text> : null}
        </View>
      </View>
      {controls}
    </View>
  );

  if (embedded) {
    return <View className="min-h-14 px-4 py-3">{body}</View>;
  }

  if (plated) {
    return <FieldSurface faceClassName={cardClassName}>{body}</FieldSurface>;
  }

  return (
    <View className={`${cardClassName} rounded-control border border-border-accent bg-bg-card`}>
      {body}
    </View>
  );
}
