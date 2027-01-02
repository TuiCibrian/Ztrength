import { useFocusEffect, useRouter } from 'expo-router';
import { Minus, Plus, WifiOff } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { MasterLayout } from '@/components/MasterLayout';
import { SkinPressable } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { NumericTextField } from '@/components/theme/NumericTextField';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { TextInput } from '@/components/theme/TextInput';
import {
  type WaterContainerInfo,
  WaterContainerService,
} from '@/database/services/WaterContainerService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';
import { CONTAINER_DRAWINGS, type ContainerDrawing, waterRules } from '@/utils/water/rules';
import { formatWaterInUnits } from '@/utils/water/volume';

import { WaterContainerIcon } from './WaterDrawings';

const PRESET_AMOUNTS_ML = [500, 750, 1000] as const;
const STEP_ML = waterRules.containers.minAmountMl;

type WaterContainerEditorProps = {
  containerId: string;
};

function parseCustomAmount(input: string): number | null {
  const trimmed = input.trim().replace(',', '.');
  if (!trimmed) {
    return null;
  }

  const value = Number(trimmed);
  return Number.isFinite(value) ? Math.round(value) : null;
}

export function WaterContainerEditor({ containerId }: WaterContainerEditorProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();
  const { minAmountMl, maxAmountMl, maxNameLength } = waterRules.containers;

  const [container, setContainer] = useState<WaterContainerInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [amountMl, setAmountMl] = useState(250);
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [customText, setCustomText] = useState('250');
  const [drawing, setDrawing] = useState<ContainerDrawing>('glass');
  const [name, setName] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const found = await WaterContainerService.getById(containerId);
      if (!found) {
        setHasError(true);
        return;
      }

      setContainer(found);
      setAmountMl(found.amountMl);
      setDrawing(found.drawing);
      setName(found.name ?? '');
      const isPreset = (PRESET_AMOUNTS_ML as readonly number[]).includes(found.amountMl);
      setMode(isPreset ? 'preset' : 'custom');
      setCustomText(String(found.amountMl));
    } catch (error) {
      handleError(error, 'WaterContainerEditor.load', { showSnackbar: false });
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [containerId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const displayName = useMemo(() => {
    if (!container) {
      return t('nutrition.water.containerEditor.title');
    }

    return container.name || t(`nutrition.water.containerNames.${container.drawing}`);
  }, [container, t]);

  const changeAmount = (delta: number) => {
    const next = Math.min(maxAmountMl, Math.max(minAmountMl, amountMl + delta));
    setAmountMl(next);
    setMode('custom');
    setCustomText(String(next));
    setAmountError(null);
  };

  const choosePreset = (value: (typeof PRESET_AMOUNTS_ML)[number]) => {
    setMode('preset');
    setAmountMl(value);
    setCustomText(String(value));
    setAmountError(null);
  };

  const chooseCustom = () => {
    setMode('custom');
    setCustomText(String(amountMl));
    setAmountError(null);
  };

  const commitCustomText = (text: string) => {
    setCustomText(text);
    setAmountError(null);
    const parsed = parseCustomAmount(text);
    if (parsed !== null && parsed >= minAmountMl && parsed <= maxAmountMl) {
      setAmountMl(parsed);
    }
  };

  const save = async () => {
    if (!container || busy) {
      return;
    }

    let nextAmount = amountMl;
    if (mode === 'custom') {
      const parsed = parseCustomAmount(customText);
      if (parsed === null || parsed < minAmountMl || parsed > maxAmountMl) {
        setAmountError(t('nutrition.water.amountInvalid', { min: minAmountMl, max: maxAmountMl }));
        return;
      }

      nextAmount = parsed;
    }

    const nextName = name.trim();
    if (!container.builtinKey && !nextName) {
      setNameError(t('nutrition.water.containerEditor.missingName'));
      return;
    }

    setBusy(true);
    try {
      await WaterContainerService.update(container.id, {
        amountMl: nextAmount,
        drawing,
        name: container.builtinKey ? nextName || null : nextName,
      });
      showSnackbar('success', t('nutrition.water.containerEditor.saved'));
      router.back();
    } catch (error) {
      handleError(error, 'WaterContainerEditor.save', {
        snackbarMessage: t('nutrition.water.errorSave'),
      });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!container?.builtinKey || busy) {
      return;
    }

    setBusy(true);
    try {
      const restored = await WaterContainerService.reset(container.id);
      const restoredIsPreset = (PRESET_AMOUNTS_ML as readonly number[]).includes(restored.amountMl);
      setContainer(restored);
      setAmountMl(restored.amountMl);
      setDrawing(restored.drawing);
      setName('');
      setMode(restoredIsPreset ? 'preset' : 'custom');
      setCustomText(String(restored.amountMl));
      setAmountError(null);
      setNameError(null);
      showSnackbar('success', t('nutrition.water.containerEditor.resetDone'));
    } catch (error) {
      handleError(error, 'WaterContainerEditor.reset', {
        snackbarMessage: t('nutrition.water.errorSave'),
      });
    } finally {
      setBusy(false);
    }
  };

  let content;
  if (isLoading) {
    content = (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={theme.colors.status.water} />
      </View>
    );
  } else if (hasError || !container) {
    content = (
      <View className="flex-1 items-center justify-center px-6">
        <ErrorStateCard
          icon={WifiOff}
          title={t('nutrition.water.loadError')}
          description={t('errors.somethingWentWrong')}
          onButtonPress={() => void load()}
        />
      </View>
    );
  } else {
    content = (
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="gap-4 px-4 py-4">
          <GenericCard variant="flat">
            <View className="items-center gap-4 p-5">
              <WaterContainerIcon drawing={drawing} size={92} color={theme.colors.status.water} />
              <View className="w-full flex-row items-center justify-between">
                <IconButton
                  icon={Minus}
                  accessibilityLabel={t('nutrition.water.containerEditor.decrease')}
                  onPress={() => changeAmount(-STEP_ML)}
                  disabled={busy}
                  variant="filled"
                />
                <Text className="text-4xl font-bold tabular-nums text-text-primary">
                  {formatWaterInUnits(locale, amountMl, units)}
                </Text>
                <IconButton
                  icon={Plus}
                  accessibilityLabel={t('nutrition.water.containerEditor.increase')}
                  onPress={() => changeAmount(STEP_ML)}
                  disabled={busy}
                  variant="filled"
                />
              </View>
            </View>
          </GenericCard>

          <GenericCard variant="flat">
            <View className="gap-3 p-4">
              <Text className="text-base font-semibold text-text-primary">
                {t('nutrition.water.containerEditor.amount')}
              </Text>
              <View className="flex-row gap-2">
                {PRESET_AMOUNTS_ML.map((preset) => {
                  const selected = mode === 'preset' && amountMl === preset;
                  return (
                    <SkinPressable
                      key={preset}
                      tone={selected ? 'primary' : 'neutral'}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => choosePreset(preset)}
                      testID={`water-preset-${preset}`}
                      className="min-h-11 flex-1 items-center justify-center rounded-control border px-1 active:opacity-80"
                      style={{
                        borderColor: selected
                          ? theme.colors.status.water
                          : theme.colors.border.light,
                        backgroundColor: selected
                          ? theme.colors.status.water10
                          : theme.colors.background.primary,
                      }}
                    >
                      <Text className="text-sm font-medium text-text-primary" numberOfLines={1}>
                        {formatWaterInUnits(locale, preset, units)}
                      </Text>
                    </SkinPressable>
                  );
                })}
                <SkinPressable
                  tone={mode === 'custom' ? 'primary' : 'neutral'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === 'custom' }}
                  onPress={chooseCustom}
                  testID="water-preset-custom"
                  className="min-h-11 flex-1 items-center justify-center rounded-control border px-1 active:opacity-80"
                  style={{
                    borderColor:
                      mode === 'custom' ? theme.colors.status.water : theme.colors.border.light,
                    backgroundColor:
                      mode === 'custom'
                        ? theme.colors.status.water10
                        : theme.colors.background.primary,
                  }}
                >
                  <Text className="text-sm font-medium text-text-primary" numberOfLines={1}>
                    {t('nutrition.water.containerEditor.customAmount')}
                  </Text>
                </SkinPressable>
              </View>
              {mode === 'custom' ? (
                <View className="gap-2">
                  <Text className="text-xs text-text-secondary">
                    {t('nutrition.water.manageLogs.amountLabel')}
                  </Text>
                  <NumericTextField
                    value={customText}
                    onChangeText={commitCustomText}
                    integer
                    size="field"
                    accessibilityLabel={t('nutrition.water.manageLogs.amountLabel')}
                    invalid={amountError !== null}
                    testID="water-custom-amount"
                  />
                  {amountError ? (
                    <Text className="text-sm" style={{ color: theme.colors.status.error }}>
                      {amountError}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </GenericCard>

          <GenericCard variant="flat">
            <View className="gap-3 p-4">
              <Text className="text-base font-semibold text-text-primary">
                {t('nutrition.water.containerEditor.drawing')}
              </Text>
              <View className="flex-row gap-2">
                {CONTAINER_DRAWINGS.map((option) => {
                  const selected = drawing === option;
                  return (
                    <SkinPressable
                      key={option}
                      tone={selected ? 'primary' : 'neutral'}
                      accessibilityRole="button"
                      accessibilityLabel={t(`nutrition.water.containerNames.${option}`)}
                      accessibilityState={{ selected }}
                      onPress={() => setDrawing(option)}
                      testID={`water-drawing-${option}`}
                      className="min-h-16 flex-1 items-center justify-center rounded-control border active:opacity-80"
                      style={{
                        borderColor: selected
                          ? theme.colors.status.water
                          : theme.colors.border.light,
                        backgroundColor: selected
                          ? theme.colors.status.water10
                          : theme.colors.background.primary,
                      }}
                    >
                      <WaterContainerIcon
                        drawing={option}
                        size={28}
                        color={selected ? theme.colors.status.water : theme.colors.text.secondary}
                      />
                    </SkinPressable>
                  );
                })}
              </View>
            </View>
          </GenericCard>

          <GenericCard variant="flat">
            <View className="p-4">
              <TextInput
                label={t('common.name')}
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  setNameError(null);
                }}
                placeholder={t('nutrition.water.containerEditor.namePlaceholder')}
                maxLength={maxNameLength}
                error={nameError}
              />
            </View>
          </GenericCard>

          <Button
            label={t('common.save')}
            variant="gradientCta"
            width="full"
            loading={busy}
            disabled={busy}
            onPress={() => void save()}
          />
          {container.builtinKey ? (
            <Button
              label={t('nutrition.water.containerEditor.reset')}
              variant="outline"
              width="full"
              disabled={busy}
              onPress={() => void reset()}
            />
          ) : null}
          <Text className="px-1 text-xs text-text-secondary">
            {t('nutrition.water.containerEditor.note')}
          </Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <MasterLayout>
      <ScreenHeader title={displayName} lockArea="nutrition" />
      <AreaLockGate area="nutrition">{content}</AreaLockGate>
    </MasterLayout>
  );
}
