import { usePreventRemove, useRouter } from 'expo-router';
import { CircleAlert, List, Timer, X } from 'lucide-react-native';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import { NotificationsOffNotice } from '@/components/notifications/NotificationsOffNotice';
import { ScreenLayout } from '@/components/ScreenLayout';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useAppLock } from '@/context/AppLockContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { useRecipeDetail } from '@/hooks/useRecipeDetail';
import { useRecipeTimers } from '@/hooks/useRecipeTimers';
import { useTheme } from '@/hooks/useTheme';
import { recipeBaseServings, recipeScale, stepMatchedIngredients } from '@/utils/recipeDetail';
import {
  isRecipeTimerFinished,
  isRecipeTimerRunning,
  recipeTimerClockParts,
  recipeTimerRemainingSeconds,
} from '@/utils/recipeTimers';

import { RecipeIngredientList } from './RecipeIngredientRow';

function parseServingsParam(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return null;
  }

  return Math.round(parsed);
}

function parseStepParam(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return null;
  }

  return parsed - 1;
}

export function RecipeCookScreen({
  mealId,
  servingsParam,
  stepParam,
}: {
  mealId: string;
  servingsParam?: string;
  stepParam?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const nested = useCloseAfterNestedModals(() => {});
  const insets = useAppSafeAreaInsets();
  const { formatInteger } = useFormatAppNumber();
  const { isLocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const delivery = useNotificationDelivery();
  const { state, reload } = useRecipeDetail(mealId);
  const readyData = state.status === 'ready' ? state.data : null;
  const baseServings = readyData ? recipeBaseServings(readyData.meal) : 1;
  const viewServings = parseServingsParam(servingsParam) ?? baseServings;
  const scale = recipeScale(baseServings, viewServings);
  const steps = readyData?.steps ?? [];
  const requestedStepIndex = parseStepParam(stepParam);
  const [stepIndex, setStepIndex] = useKeyedState<number>(
    () => requestedStepIndex ?? 0,
    [mealId, readyData?.meal.id, requestedStepIndex]
  );
  const safeStepIndex = steps.length > 0 ? Math.min(stepIndex, steps.length - 1) : 0;
  const currentStep = steps[safeStepIndex] ?? null;

  const {
    loaded: timersLoaded,
    runningTimers,
    finishedTimers,
    now,
    startTimer,
    stopTimer,
  } = useRecipeTimers({
    mealId: readyData?.meal.id ?? mealId,
    recipeName: readyData?.meal.name ?? '',
    servings: viewServings,
    notificationsAvailable: !delivery.blocked,
    onNotificationAttempt: delivery.refresh,
  });
  const recipeTimers = useMemo(
    () => [...runningTimers, ...finishedTimers],
    [runningTimers, finishedTimers]
  );
  const listedTimers = useMemo(
    () => recipeTimers.filter((timer) => timer.stepIndex !== safeStepIndex),
    [recipeTimers, safeStepIndex]
  );
  const hasRunningTimers = runningTimers.length > 0;
  const timerShown = (currentStep?.timerSeconds ?? 0) > 0 || recipeTimers.length > 0;
  const [allowLeave, setAllowLeave] = useState(false);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const pendingRepeat = useRef<(() => void) | null>(null);
  const [ingredientsVisible, setIngredientsVisible] = useKeyedState<boolean>(
    () => false,
    [nutritionLocked]
  );
  const [logVisible, setLogVisible] = useKeyedState<boolean>(() => false, [nutritionLocked]);

  useKeepScreenAwake(
    'recipe-cook',
    state.status === 'ready' && steps.length > 0 && !nutritionLocked
  );

  usePreventRemove(hasRunningTimers && !allowLeave, ({ repeat }) => {
    pendingRepeat.current = repeat;
    setLeaveConfirm(true);
  });

  useEffect(() => {
    if (!allowLeave) {
      return;
    }

    const repeat = pendingRepeat.current;
    pendingRepeat.current = null;
    repeat?.();
  }, [allowLeave]);

  const matchedIngredients = useMemo(
    () =>
      currentStep ? stepMatchedIngredients(currentStep.text, readyData?.ingredients ?? []) : [],
    [currentStep, readyData?.ingredients]
  );

  const clock = (totalSeconds: number) => {
    const { minutes, seconds } = recipeTimerClockParts(totalSeconds);

    return `${formatInteger(minutes, { useGrouping: false })}:${formatInteger(seconds, {
      useGrouping: false,
      minimumIntegerDigits: 2,
    })}`;
  };

  const activeForStep = recipeTimers.find((timer) => timer.stepIndex === safeStepIndex);
  const activeForStepRunning = activeForStep ? isRecipeTimerRunning(activeForStep, now) : false;
  const activeForStepFinished = activeForStep ? isRecipeTimerFinished(activeForStep, now) : false;
  const isLastStep = safeStepIndex === steps.length - 1;
  const isReady = state.status === 'ready' && steps.length > 0;
  let headerTitle = t('food.recipe.cook.title');
  if (nutritionLocked) {
    headerTitle = '';
  } else if (isReady && currentStep) {
    headerTitle = t('food.recipe.cook.stepOf', {
      current: formatInteger(safeStepIndex + 1),
      total: formatInteger(steps.length),
    });
  }

  let body: ReactNode;
  if (state.status === 'loading') {
    body = (
      <GenericCard variant="flat">
        <View className="items-center gap-3 p-6">
          <ActivityIndicator size="small" color={theme.colors.text.secondary} />
          <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
        </View>
      </GenericCard>
    );
  } else if (state.status === 'error') {
    body = (
      <ErrorStateCard
        icon={CircleAlert}
        title={t('food.recipe.cook.loadFailedTitle')}
        description={t('food.recipe.cook.loadFailedDescription')}
        onButtonPress={() => void reload()}
      />
    );
  } else if (state.status === 'missing') {
    body = (
      <EmptyStateCard
        icon={CircleAlert}
        title={t('food.recipe.detail.notFoundTitle')}
        description={t('food.recipe.detail.notFoundDescription')}
        buttonLabel={t('common.back')}
        onButtonPress={() => router.back()}
      />
    );
  } else if (steps.length === 0 || !currentStep) {
    body = (
      <EmptyStateCard
        icon={CircleAlert}
        title={t('food.recipe.cook.noSteps')}
        description={t('food.recipe.cook.noStepsDescription')}
        buttonLabel={t('common.back')}
        onButtonPress={() => router.back()}
      />
    );
  } else {
    body = (
      <View className="gap-5">
        <View className="flex-row gap-1">
          {steps.map((step, index) => (
            <View
              key={step.id}
              className="h-1.5 flex-1 rounded-full"
              style={{
                backgroundColor:
                  index <= safeStepIndex
                    ? theme.colors.accent.primary
                    : theme.colors.background.ink10,
              }}
            />
          ))}
        </View>
        <Text className="text-2xl font-semibold leading-snug text-text-primary">
          {currentStep.text}
        </Text>
        {matchedIngredients.length > 0 ? (
          <GenericCard variant="flat">
            <View className="p-4">
              <RecipeIngredientList nodes={matchedIngredients} scale={scale} />
            </View>
          </GenericCard>
        ) : null}
        {currentStep.timerSeconds !== null && currentStep.timerSeconds > 0 ? (
          <GenericCard variant="flat">
            <View className="gap-3 p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-sm font-semibold text-text-secondary">
                  {t('food.recipe.cook.timer')}
                </Text>
                {activeForStepFinished ? (
                  <View className="flex-row items-center gap-1">
                    <Text
                      className="text-sm font-semibold text-status-success"
                      testID="recipe-step-timer-ready"
                    >
                      {t('food.recipe.cook.timerReady')}
                    </Text>
                    <IconButton
                      icon={X}
                      variant="header"
                      size="sm"
                      accessibilityLabel={t('food.recipe.cook.dismissTimer')}
                      onPress={() => activeForStep && stopTimer(activeForStep.id)}
                    />
                  </View>
                ) : null}
              </View>
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <Text
                  className="text-4xl font-bold tabular-nums text-text-primary"
                  testID="recipe-step-timer"
                >
                  {clock(
                    activeForStep
                      ? recipeTimerRemainingSeconds(activeForStep, now)
                      : currentStep.timerSeconds
                  )}
                </Text>
                {activeForStep && activeForStepRunning ? (
                  <Button
                    label={t('food.recipe.cook.stopTimer')}
                    variant="secondary"
                    size="sm"
                    onPress={() => stopTimer(activeForStep.id)}
                  />
                ) : (
                  <Button
                    label={t('food.recipe.cook.startTimer')}
                    variant="gradientCta"
                    size="sm"
                    disabled={!timersLoaded}
                    onPress={() => startTimer(safeStepIndex, currentStep.timerSeconds as number)}
                  />
                )}
              </View>
            </View>
          </GenericCard>
        ) : null}
        {listedTimers.length > 0 ? (
          <View className="gap-2">
            <SectionLabel>{t('food.recipe.cook.timers')}</SectionLabel>
            <GenericCard variant="flat">
              <View className="p-2">
                {listedTimers.map((timer, index) => {
                  const finished = isRecipeTimerFinished(timer, now);

                  return (
                    <View
                      key={timer.id}
                      className={`flex-row items-center gap-3 px-2 py-2 ${
                        index === listedTimers.length - 1 ? '' : 'border-b border-border-light'
                      }`}
                    >
                      <Timer
                        size={theme.iconSize.md}
                        color={finished ? theme.colors.status.success : theme.colors.accent.primary}
                      />
                      <View className="min-w-0 flex-1">
                        <Text className="text-sm text-text-primary">
                          {t('food.recipe.cook.timerForStep', {
                            number: formatInteger(timer.stepIndex + 1),
                          })}
                        </Text>
                        {finished ? (
                          <Text className="text-xs font-semibold text-status-success">
                            {t('food.recipe.cook.timerReady')}
                          </Text>
                        ) : null}
                      </View>
                      <Text className="text-base font-semibold tabular-nums text-text-primary">
                        {clock(recipeTimerRemainingSeconds(timer, now))}
                      </Text>
                      <IconButton
                        icon={X}
                        variant="header"
                        size="sm"
                        accessibilityLabel={
                          finished
                            ? t('food.recipe.cook.dismissTimer')
                            : t('food.recipe.cook.stopTimer')
                        }
                        onPress={() => stopTimer(timer.id)}
                      />
                    </View>
                  );
                })}
              </View>
            </GenericCard>
          </View>
        ) : null}
        <NotificationsOffNotice
          delivery={delivery}
          show={timerShown}
          testID="recipe-cook-notices-off"
        />
      </View>
    );
  }

  const footer =
    isReady && !nutritionLocked ? (
      <View
        className="flex-row gap-3 border-t border-border-light bg-bg-primary px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, theme.spacing.padding.lg) }}
      >
        <View className="flex-1">
          <Button
            label={t('food.recipe.cook.previous')}
            variant="secondary"
            size="md"
            width="full"
            disabled={safeStepIndex === 0}
            onPress={() => {
              if (nutritionLocked) {
                return;
              }

              setStepIndex(Math.max(0, safeStepIndex - 1));
            }}
          />
        </View>
        <View style={{ flex: 1.5 }}>
          <Button
            label={isLastStep ? t('food.recipe.cook.finish') : t('food.recipe.cook.next')}
            variant="gradientCta"
            size="md"
            width="full"
            onPress={() => {
              if (nutritionLocked) {
                return;
              }

              if (isLastStep) {
                setLogVisible(true);
              } else {
                setStepIndex(safeStepIndex + 1);
              }
            }}
          />
        </View>
      </View>
    ) : undefined;

  const ingredientsSheetVisible = ingredientsVisible && !nutritionLocked;
  const logModal =
    !nutritionLocked && logVisible && readyData ? (
      <FoodMealTrackingDetailsModal
        visible={logVisible}
        meal={readyData.meal}
        onClose={() => setLogVisible(false)}
        onLogMeal={() => {
          setLogVisible(false);
          router.back();
        }}
      />
    ) : null;

  return (
    <ScreenLayout bottomBar={footer}>
      <ScreenHeader
        title={headerTitle}
        lockArea="nutrition"
        actions={
          isReady && !nutritionLocked ? (
            <IconButton
              icon={List}
              variant="ghost"
              accessibilityLabel={t('food.recipe.cook.ingredientsButton')}
              onPress={() => {
                if (nutritionLocked) {
                  return;
                }

                setIngredientsVisible(true);
              }}
              testID="recipe-cook-ingredients"
            />
          ) : undefined
        }
      />
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="px-4 py-4">{body}</View>
        </ScrollView>
      </AreaLockGate>
      <NestedModalScope closer={nested}>
        <BottomPopUp
          visible={ingredientsSheetVisible}
          onClose={() => setIngredientsVisible(false)}
          title={t('food.recipe.cook.ingredients')}
        >
          {readyData && readyData.ingredients.length > 0 ? (
            <RecipeIngredientList nodes={readyData.ingredients} scale={scale} showNested />
          ) : (
            <Text className="text-sm text-text-secondary">
              {t('food.recipe.detail.noIngredients')}
            </Text>
          )}
        </BottomPopUp>
        <ConfirmationModal
          visible={leaveConfirm}
          onClose={() => setLeaveConfirm(false)}
          onConfirm={() => {
            setLeaveConfirm(false);
            setAllowLeave(true);
          }}
          title={t('food.recipe.cook.leaveTitle')}
          message={t(
            delivery.blocked
              ? 'food.recipe.cook.leaveMessageNoAlerts'
              : 'food.recipe.cook.leaveMessage'
          )}
          confirmLabel={t('food.recipe.cook.leaveConfirm')}
          cancelLabel={t('food.recipe.cook.leaveCancel')}
        />
        {logModal}
      </NestedModalScope>
    </ScreenLayout>
  );
}
