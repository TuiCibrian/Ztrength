import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { waterDayRoute } from '@/constants/waterRoutes';
import { WaterService } from '@/database/services/WaterService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useWaterDayData } from '@/hooks/useWaterDayData';
import { WaterNotificationService } from '@/services/WaterNotificationService';
import { formatLocalCalendarDayIso, localCalendarDayFromParam } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { glassDrawings } from '@/utils/water/glasses';
import { logMomentForDay } from '@/utils/water/logTime';
import { BUILT_IN_CONTAINER_IDS, waterRules } from '@/utils/water/rules';
import { formatWaterInUnits } from '@/utils/water/volume';

import { WaterGlass } from './WaterDrawings';

const GLASSES_PER_ROW = 6;

type WaterDiaryCardProps = {
  date: Date;
};

export function WaterDiaryCard({ date }: WaterDiaryCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { units } = useSettings();
  const { locale } = useFormatAppNumber();
  const { data, isLoading, hasError, reload } = useWaterDayData(date);
  const [busy, setBusy] = useState(false);

  const day = useMemo(() => localCalendarDayFromParam(formatLocalCalendarDayIso(date)), [date]);
  const defaultGlassMl =
    waterRules.builtInContainers.find(({ key }) => key === 'glass')?.amountMl ?? 250;
  const glassMl = data?.glass?.amountMl ?? defaultGlassMl;
  const goal = data?.summary.goal ?? null;
  const drunkMl = data?.summary.drunkMl ?? 0;
  const drawings = useMemo(
    () => glassDrawings(drunkMl, goal?.totalMl ?? 0, glassMl),
    [drunkMl, goal?.totalMl, glassMl]
  );
  const rows = useMemo(() => {
    const chunks: (typeof drawings)[] = [];
    for (let index = 0; index < drawings.length; index += GLASSES_PER_ROW) {
      chunks.push(drawings.slice(index, index + GLASSES_PER_ROW));
    }

    return chunks;
  }, [drawings]);

  let lastFullIndex = -1;
  for (let index = drawings.length - 1; index >= 0; index -= 1) {
    if (drawings[index].isFull) {
      lastFullIndex = index;
      break;
    }
  }

  const addGlass = useCallback(async () => {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      await WaterService.addFromContainer(BUILT_IN_CONTAINER_IDS.glass, {
        loggedAt: logMomentForDay(day, new Date()),
      });
      inBackground(WaterNotificationService.scheduleWaterReminders(), 'waterCard.reminders');
      await reload();
    } catch (error) {
      handleError(error, 'WaterDiaryCard.addGlass', {
        snackbarMessage: t('nutrition.water.errorSave'),
      });
    } finally {
      setBusy(false);
    }
  }, [busy, day, reload, t]);

  const removeGlass = useCallback(async () => {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      await WaterService.removeLast({ day });
      inBackground(WaterNotificationService.scheduleWaterReminders(), 'waterCard.reminders');
      await reload();
    } catch (error) {
      handleError(error, 'WaterDiaryCard.removeGlass', {
        snackbarMessage: t('nutrition.water.errorSave'),
      });
    } finally {
      setBusy(false);
    }
  }, [busy, day, reload, t]);

  const openWater = () => {
    router.push(waterDayRoute(formatLocalCalendarDayIso(date)));
  };

  let rightNote: string | null = null;
  if (goal && drunkMl >= goal.totalMl) {
    rightNote = t('nutrition.water.goalReached');
  } else if (goal && goal.workoutBonusMl > 0) {
    rightNote = t('nutrition.water.workoutBonus', {
      amount: formatWaterInUnits(locale, goal.workoutBonusMl, units),
    });
  }

  const goalText = goal
    ? t('nutrition.water.ofGoal', {
        goal: formatWaterInUnits(locale, goal.totalMl, units),
      })
    : t('nutrition.water.setGoal');

  const glassAction = (drawing: (typeof drawings)[number]) => {
    if (drawing.isFull && drawing.index === lastFullIndex) {
      return { onPress: () => void removeGlass(), label: t('nutrition.water.removeGlass') };
    }

    if (drawing.isEmpty) {
      return { onPress: () => void addGlass(), label: t('nutrition.water.addGlass') };
    }

    return {
      onPress: undefined,
      label: t('nutrition.water.glassPosition', {
        index: drawing.index + 1,
        total: drawings.length,
      }),
    };
  };

  let body;
  if (isLoading) {
    body = (
      <View className="items-center py-4">
        <ActivityIndicator size="small" color={theme.colors.status.water} />
      </View>
    );
  } else if (hasError) {
    body = (
      <View className="items-center gap-2 py-2">
        <Text className="text-sm text-text-secondary">{t('nutrition.water.loadError')}</Text>
        <Button
          label={t('common.tryAgain')}
          variant="outline"
          size="sm"
          onPress={() => void reload()}
        />
      </View>
    );
  } else {
    body = (
      <>
        <View className="flex-row flex-wrap items-baseline gap-1.5">
          <Text
            className="text-3xl font-bold tabular-nums text-text-primary"
            testID="water-card-total"
          >
            {formatWaterInUnits(locale, drunkMl, units)}
          </Text>
          <Text className="text-sm text-text-secondary" testID="water-card-goal">
            {goalText}
          </Text>
        </View>

        {drawings.length > 0 ? (
          <View className="gap-2">
            {rows.map((row, rowIndex) => (
              <View key={rowIndex} className="flex-row gap-1">
                {Array.from({ length: GLASSES_PER_ROW }, (_, cellIndex) => {
                  const drawing = row[cellIndex];
                  if (!drawing) {
                    return <View key={cellIndex} className="flex-1" />;
                  }

                  const action = glassAction(drawing);
                  return (
                    <View key={cellIndex} className="flex-1 items-center">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={action.label}
                        accessibilityState={{ disabled: !action.onPress || busy }}
                        disabled={!action.onPress || busy}
                        hitSlop={4}
                        onPress={action.onPress}
                        testID={`water-glass-${drawing.index}`}
                      >
                        <WaterGlass
                          fill={drawing.fill}
                          filledColor={theme.colors.status.water}
                          emptyColor={theme.colors.text.tertiary}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('nutrition.water.title')}
          onPress={openWater}
          className="flex-row items-center gap-2 active:opacity-70"
        >
          <Text className="text-base font-semibold text-text-primary">
            {t('nutrition.water.title')}
          </Text>
          <View className="min-w-0 flex-1" />
          {rightNote ? (
            <Text className="shrink text-xs text-text-secondary" numberOfLines={1}>
              {rightNote}
            </Text>
          ) : null}
          <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
        </Pressable>
        {body}
      </View>
    </GenericCard>
  );
}
