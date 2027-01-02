import { useRouter } from 'expo-router';
import { CircleAlert, CookingPot, Minus, Pencil, Plus } from 'lucide-react-native';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, ScrollView, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { GenericCard } from '@/components/cards/GenericCard';
import { AreaLockGate } from '@/components/lock/AreaLockGate';
import { CreateMealModal } from '@/components/modals/CreateMealModal';
import { ScreenLayout } from '@/components/ScreenLayout';
import { Button } from '@/components/theme/Button';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { ErrorStateCard } from '@/components/theme/ErrorStateCard';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { IconButton } from '@/components/theme/IconButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { recipeCookRoute, recipeRoute } from '@/constants/recipeRoutes';
import { useAppLock } from '@/context/AppLockContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useImageFailed } from '@/hooks/useImageFailed';
import { useKeyedState } from '@/hooks/useKeyedState';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useRecipeDetail } from '@/hooks/useRecipeDetail';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import { handleError } from '@/utils/handleError';
import {
  adjustRecipeServings,
  MAX_VIEW_SERVINGS,
  recipeBaseServings,
  recipeKcalPerServing,
  recipeScale,
} from '@/utils/recipeDetail';
import { isMealDifficulty } from '@/utils/recipeMeta';

import { RecipeIngredientList } from './RecipeIngredientRow';

function StatsCard({
  minutes,
  difficulty,
  kcalPerServing,
}: {
  minutes: number | null;
  difficulty: string | null;
  kcalPerServing: number | null;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();

  const stats: { key: string; value: string; label: string }[] = [];
  if (minutes !== null) {
    stats.push({
      key: 'time',
      value: t('food.recipe.detail.minutes', { amount: formatInteger(minutes) }),
      label: t('food.recipe.detail.time'),
    });
  }

  if (difficulty !== null) {
    stats.push({
      key: 'difficulty',
      value: t(`food.recipe.difficulty.${difficulty}`),
      label: t('food.recipe.detail.difficulty'),
    });
  }

  if (kcalPerServing !== null) {
    stats.push({
      key: 'energy',
      value: formatEnergyWithUnit(kcalPerServing, { maximumFractionDigits: 0 }),
      label: t('food.recipe.detail.perServing'),
    });
  }

  if (stats.length === 0) {
    return null;
  }

  return (
    <GenericCard variant="flat">
      <View className="flex-row p-4">
        {stats.map((stat, index) => (
          <View
            key={stat.key}
            className="min-w-0 flex-1 items-center gap-1 px-1"
            style={
              index > 0
                ? {
                    borderLeftWidth: theme.borderWidth.thin,
                    borderLeftColor: theme.colors.border.light,
                  }
                : undefined
            }
          >
            <Text
              className="text-center text-base font-semibold text-text-primary"
              numberOfLines={2}
            >
              {stat.value}
            </Text>
            <Text className="text-center text-xs text-text-secondary" numberOfLines={2}>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>
    </GenericCard>
  );
}

export function RecipeScreen({ mealId }: { mealId: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const nested = useCloseAfterNestedModals(() => {});
  const insets = useAppSafeAreaInsets();
  const { isLocked } = useAppLock();
  const nutritionLocked = isLocked('nutrition');
  const { showSnackbar } = useSnackbar();
  const { formatInteger } = useFormatAppNumber();
  const { state, reload } = useRecipeDetail(mealId);
  const [menuVisible, setMenuVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [addingToShopping, setAddingToShopping] = useState(false);
  const [shoppingChoiceVisible, setShoppingChoiceVisible] = useState(false);

  const readyData = state.status === 'ready' ? state.data : null;
  const baseServings = readyData ? recipeBaseServings(readyData.meal) : 1;
  const [viewServings, setViewServings] = useKeyedState<number>(
    () => baseServings,
    [mealId, baseServings]
  );
  const scale = recipeScale(baseServings, viewServings);
  const { failed: imageFailed, onError: handleImageError } = useImageFailed(
    readyData?.meal.imageUrl
  );

  const stats = useMemo(() => {
    if (!readyData) {
      return null;
    }

    const totalCalories = readyData.nutrients.calories;
    const kcalPerServing =
      readyData.ingredients.length > 0 && totalCalories > 0
        ? recipeKcalPerServing(totalCalories, baseServings)
        : null;

    return {
      minutes: readyData.meal.totalMinutes ?? null,
      difficulty: isMealDifficulty(readyData.meal.difficulty) ? readyData.meal.difficulty : null,
      kcalPerServing,
    };
  }, [readyData, baseServings]);

  const submitToShoppingList = async (mode: 'add' | 'replace') => {
    if (!readyData) {
      return;
    }

    setShoppingChoiceVisible(false);
    setAddingToShopping(true);
    try {
      await mealPrep.addRecipeToShoppingList({
        recipeId: readyData.meal.id,
        multiplier: recipeScale(baseServings, viewServings),
        mode,
      });
      showSnackbar('success', t('food.recipe.detail.addedToShoppingList'));
    } catch (error) {
      handleError(error, 'RecipeScreen.addToShoppingList', {
        snackbarMessage: t('food.recipe.detail.addToShoppingListFailed'),
      });
    } finally {
      setAddingToShopping(false);
    }
  };

  const handleAddToShoppingList = async () => {
    if (!readyData) {
      return;
    }

    setAddingToShopping(true);
    try {
      if (await mealPrep.hasRecipeInShoppingList(readyData.meal.id)) {
        setShoppingChoiceVisible(true);
        return;
      }

      await mealPrep.addRecipeToShoppingList({
        recipeId: readyData.meal.id,
        multiplier: recipeScale(baseServings, viewServings),
        mode: 'replace',
      });
      showSnackbar('success', t('food.recipe.detail.addedToShoppingList'));
    } catch (error) {
      handleError(error, 'RecipeScreen.addToShoppingList', {
        snackbarMessage: t('food.recipe.detail.addToShoppingListFailed'),
      });
    } finally {
      setAddingToShopping(false);
    }
  };

  const title = nutritionLocked
    ? ''
    : readyData?.meal.name || (readyData ? t('meals.untitledMeal') : t('food.recipe.detail.title'));

  const openRecipe = (id: string) => {
    router.push(recipeRoute(id));
  };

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
        title={t('food.recipe.detail.loadFailedTitle')}
        description={t('food.recipe.detail.loadFailedDescription')}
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
  } else {
    const { meal, ingredients } = state.data;
    const description = meal.description?.trim() ?? '';
    const hasStats =
      stats !== null &&
      (stats.minutes !== null || stats.difficulty !== null || stats.kcalPerServing !== null);

    body = (
      <>
        {meal.imageUrl && !imageFailed ? (
          <View className="h-48 w-full overflow-hidden rounded-card">
            <Image
              source={{ uri: meal.imageUrl }}
              className="h-full w-full"
              resizeMode="cover"
              onError={handleImageError}
            />
          </View>
        ) : null}
        {hasStats ? (
          <StatsCard
            minutes={stats.minutes}
            difficulty={stats.difficulty}
            kcalPerServing={stats.kcalPerServing}
          />
        ) : null}
        {description ? <Text className="text-sm text-text-secondary">{description}</Text> : null}
        <GenericCard variant="flat">
          <View className="gap-2 p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text
                accessibilityRole="header"
                className="text-base font-semibold text-text-primary"
              >
                {t('food.recipe.detail.ingredients')}
              </Text>
              <View className="flex-row items-center gap-1">
                <IconButton
                  icon={Minus}
                  variant="header"
                  size="sm"
                  accessibilityLabel={t('food.recipe.detail.servingsDecrease')}
                  disabled={viewServings <= 1}
                  onPress={() => setViewServings((prev) => adjustRecipeServings(prev, -1))}
                />
                <Text
                  className="text-center text-sm font-medium tabular-nums text-text-primary"
                  style={{ minWidth: 76 }}
                  testID="recipe-servings"
                >
                  {t('meals.prep.servingsCount', {
                    count: viewServings,
                    amount: formatInteger(viewServings),
                  })}
                </Text>
                <IconButton
                  icon={Plus}
                  variant="header"
                  size="sm"
                  accessibilityLabel={t('food.recipe.detail.servingsIncrease')}
                  disabled={viewServings >= MAX_VIEW_SERVINGS}
                  onPress={() => setViewServings((prev) => adjustRecipeServings(prev, 1))}
                />
              </View>
            </View>
            {ingredients.length === 0 ? (
              <Text className="text-sm text-text-secondary">
                {t('food.recipe.detail.noIngredients')}
              </Text>
            ) : (
              <RecipeIngredientList
                nodes={ingredients}
                scale={scale}
                showNested
                onOpenRecipe={openRecipe}
              />
            )}
          </View>
        </GenericCard>
      </>
    );
  }

  const footer =
    state.status === 'ready' && !nutritionLocked ? (
      <View
        className="gap-3 border-t border-border-light bg-bg-primary px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, theme.spacing.padding.lg) }}
      >
        {state.data.steps.length > 0 ? (
          <Button
            label={t('food.recipe.detail.cook')}
            icon={CookingPot}
            variant="gradientCta"
            size="md"
            width="full"
            onPress={() => router.push(recipeCookRoute(state.data.meal.id, viewServings))}
          />
        ) : null}
        <Button
          label={t('food.recipe.detail.addToShoppingList')}
          icon={Plus}
          variant="secondary"
          size="md"
          width="full"
          loading={addingToShopping}
          disabled={addingToShopping || state.data.ingredients.length === 0}
          onPress={() => void handleAddToShoppingList()}
        />
      </View>
    ) : undefined;

  return (
    <ScreenLayout bottomBar={footer}>
      <ScreenHeader
        title={title}
        lockArea="nutrition"
        actions={
          readyData ? (
            <HeaderMenuButton
              accessibilityLabel={t('food.recipe.detail.menu')}
              onPress={() => setMenuVisible(true)}
            />
          ) : undefined
        }
      />
      <AreaLockGate area="nutrition">
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="gap-3 px-4 py-4">
            {body}
            <View className="h-16" />
          </View>
        </ScrollView>
      </AreaLockGate>
      <NestedModalScope closer={nested}>
        <BottomPopUpMenu
          visible={nutritionLocked ? false : menuVisible}
          onClose={() => setMenuVisible(false)}
          title={t('food.recipe.detail.menu')}
          items={
            nutritionLocked || !readyData
              ? []
              : [
                  {
                    icon: Pencil,
                    iconColor: theme.colors.text.primary,
                    title: t('food.recipe.detail.editRecipe'),
                    onPress: () => {
                      setMenuVisible(false);
                      setEditVisible(true);
                    },
                  },
                ]
          }
        />
        {nutritionLocked || !readyData ? null : (
          <CreateMealModal
            visible={editVisible}
            meal={readyData.meal}
            onClose={() => setEditVisible(false)}
            onSave={() => void reload()}
          />
        )}
        <BottomPopUpMenu
          visible={nutritionLocked ? false : shoppingChoiceVisible}
          onClose={() => setShoppingChoiceVisible(false)}
          title={t('food.recipe.detail.alreadyInShoppingList')}
          subtitle={t('food.recipe.detail.addOrReplaceQuestion')}
          items={[
            {
              icon: Plus,
              iconColor: theme.colors.text.primary,
              title: t('food.recipe.detail.addUp'),
              onPress: () => void submitToShoppingList('add'),
            },
            {
              icon: Pencil,
              iconColor: theme.colors.text.primary,
              title: t('food.recipe.detail.replace'),
              onPress: () => void submitToShoppingList('replace'),
            },
          ]}
        />
      </NestedModalScope>
    </ScreenLayout>
  );
}
