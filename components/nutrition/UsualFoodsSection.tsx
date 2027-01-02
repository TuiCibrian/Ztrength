import type { TFunction } from 'i18next';
import { Check, Plus, UtensilsCrossed } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { ListRow } from '@/components/theme/ListRow';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { showUndoSnackbar } from '@/utils/undoSnackbar';
import {
  type TogetherChoice,
  type UsualFoodChoice,
  type UsualFoodChoices,
  visibleRecentFoods,
} from '@/utils/usualFoods';

const MEAL_KEYS: Record<MealType, string> = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
  snack: 'snack',
  other: 'other',
};

const WEEKDAY_KEYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

function fallbackName(name: string, fallback: string): string {
  return name.trim() || fallback;
}

function joinNames(names: readonly string[], t: TFunction): string {
  const fallback = t('food.generic');
  const clean = names.map((name) => fallbackName(name, fallback));
  if (clean.length <= 1) {
    return clean[0] ?? '';
  }

  return t('foodSearch.usual.listJoin', {
    head: clean.slice(0, -1).join(', '),
    last: clean[clean.length - 1],
  });
}

type UsualFoodRowProps = {
  name: string;
  subtitle: string;
  added: boolean;
  isPending: boolean;
  disabled: boolean;
  isLast: boolean;
  onPress: () => void;
};

function UsualFoodRow({
  name,
  subtitle,
  added,
  isPending,
  disabled,
  isLast,
  onPress,
}: UsualFoodRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  let trailing = <Plus size={theme.iconSize.md} color={theme.colors.text.primary} />;
  if (isPending) {
    trailing = <ActivityIndicator size="small" color={theme.colors.text.secondary} />;
  } else if (added) {
    trailing = <Check size={theme.iconSize.md} color={theme.colors.text.onAccent} />;
  }

  return (
    <View className={isLast ? undefined : 'border-b border-border-light'}>
      <ListRow
        variant="grouped"
        title={name}
        subtitle={subtitle}
        icon={UtensilsCrossed}
        iconColor={theme.colors.text.secondary}
        accessibilityLabel={t('foodSearch.usual.addNamed', { name })}
        disabled={disabled}
        onPress={onPress}
        trailing={
          <View
            className="h-8 w-8 items-center justify-center rounded-full"
            style={{
              backgroundColor: added ? theme.colors.status.green : theme.colors.background.tint,
            }}
          >
            {trailing}
          </View>
        }
      />
    </View>
  );
}

type UsualFoodsSectionProps = {
  choices: UsualFoodChoices;
  mealType: MealType;
  logDate?: Date;
  onLogged: () => void;
  onFirstNutritionLog?: () => void;
  intuitiveEatingMode?: boolean;
};

export function UsualFoodsSection({
  choices,
  mealType,
  logDate,
  onLogged,
  onFirstNutritionLog,
  intuitiveEatingMode = false,
}: UsualFoodsSectionProps) {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatDecimal } = useFormatAppNumber();
  const pendingRef = useRef(false);
  const resetKey = `${mealType}|${logDate?.getTime() ?? ''}`;
  const [addedKeys, setAddedKeys] = useKeyedState<ReadonlySet<string>>(
    () => new Set<string>(),
    [resetKey]
  );
  const [pendingKey, setPendingKey] = useKeyedState<string | null>(() => null, [resetKey]);

  const recent = visibleRecentFoods(choices);
  const hasAny = choices.usual.length > 0 || choices.together.length > 0 || recent.length > 0;
  if (!hasAny) {
    return (
      <Text className="py-8 text-center text-text-secondary">{t('foodSearch.noRecentFoods')}</Text>
    );
  }

  const foodName = (item: UsualFoodChoice) => fallbackName(item.name, t('food.generic'));
  const togetherName = (choice: TogetherChoice) =>
    choice.kind === 'meal'
      ? fallbackName(choice.name, t('meals.untitledMeal'))
      : joinNames(choice.names, t);

  const foodSubtitle = (item: UsualFoodChoice) => {
    const amount = item.perServing
      ? `${formatDecimal(item.amount, 2)} ${t('food.foodDetails.serving')}`
      : formatMass(item.gramWeight);
    if (intuitiveEatingMode || item.calories <= 0) {
      return amount;
    }

    return t('foodSearch.usual.amountEnergy', {
      amount,
      energy: formatEnergyWithUnit(item.calories, { maximumFractionDigits: 0 }),
    });
  };

  const togetherSubtitle = (choice: TogetherChoice) => {
    const count = t('food.externalLog.review.foodCount', { count: choice.foodCount });
    if (intuitiveEatingMode || choice.calories <= 0) {
      return count;
    }

    return t('foodSearch.usual.amountEnergy', {
      amount: count,
      energy: formatEnergyWithUnit(choice.calories, { maximumFractionDigits: 0 }),
    });
  };

  const add = async (key: string, choice: UsualFoodChoice | TogetherChoice, name: string) => {
    if (pendingRef.current || addedKeys.has(key)) {
      return;
    }

    pendingRef.current = true;
    setPendingKey(key);
    try {
      const logs = await NutritionService.logUsualChoice(choice, {
        mealType,
        date: logDate,
        displayName: name,
      });
      setAddedKeys((previous) => new Set([...previous, key]));
      showUndoSnackbar({
        message: t('foodSearch.usual.added', { name }),
        context: 'UsualFoodsSection.undo',
        undo: async () => {
          await NutritionService.deleteNutritionLogsBatch(logs);
          setAddedKeys((previous) => {
            const next = new Set(previous);
            next.delete(key);
            return next;
          });
          onLogged();
        },
      });
      onLogged();
      onFirstNutritionLog?.();
      confirmHaptic();
    } catch (error) {
      handleError(error, 'UsualFoodsSection.add', {
        snackbarMessage: t('foodSearch.usual.addError'),
      });
    } finally {
      pendingRef.current = false;
      setPendingKey(null);
    }
  };

  const mealKey = MEAL_KEYS[mealType];
  const weekdayKey = WEEKDAY_KEYS[choices.weekday] ?? 'monday';
  const usualTitle = choices.weekdayDecides
    ? t(`foodSearch.usual.titleWeekday.${mealKey}`, {
        weekday: t(`foodSearch.usual.weekdays.${weekdayKey}`),
      })
    : t(`foodSearch.usual.title.${mealKey}`);

  return (
    <View className="gap-3">
      {choices.usual.length > 0 ? (
        <GenericCard variant="flat">
          <View className="pb-1">
            <Text className="px-4 pb-1 pt-3 text-base font-semibold text-text-primary">
              {usualTitle}
            </Text>
            {choices.usual.map((item, index) => {
              const name = foodName(item);
              const added = addedKeys.has(item.key);
              return (
                <UsualFoodRow
                  key={item.key}
                  name={name}
                  subtitle={foodSubtitle(item)}
                  added={added}
                  isPending={pendingKey === item.key}
                  disabled={added || pendingKey !== null}
                  isLast={index === choices.usual.length - 1}
                  onPress={() => void add(item.key, item, name)}
                />
              );
            })}
          </View>
        </GenericCard>
      ) : null}

      {choices.together.length > 0 ? (
        <GenericCard variant="flat">
          <View className="pb-1">
            <Text className="px-4 pb-1 pt-3 text-base font-semibold text-text-primary">
              {t('foodSearch.usual.together')}
            </Text>
            {choices.together.map((choice, index) => {
              const name = togetherName(choice);
              const added = addedKeys.has(choice.key);
              return (
                <UsualFoodRow
                  key={choice.key}
                  name={name}
                  subtitle={togetherSubtitle(choice)}
                  added={added}
                  isPending={pendingKey === choice.key}
                  disabled={added || pendingKey !== null}
                  isLast={index === choices.together.length - 1}
                  onPress={() => void add(choice.key, choice, name)}
                />
              );
            })}
          </View>
        </GenericCard>
      ) : null}

      {recent.length > 0 ? (
        <GenericCard variant="flat">
          <View className="pb-1">
            <Text className="px-4 pb-1 pt-3 text-base font-semibold text-text-primary">
              {t('foodSearch.usual.recent')}
            </Text>
            {recent.map((item, index) => {
              const name = foodName(item);
              const added = addedKeys.has(item.key);
              return (
                <UsualFoodRow
                  key={item.key}
                  name={name}
                  subtitle={foodSubtitle(item)}
                  added={added}
                  isPending={pendingKey === item.key}
                  disabled={added || pendingKey !== null}
                  isLast={index === recent.length - 1}
                  onPress={() => void add(item.key, item, name)}
                />
              );
            })}
          </View>
        </GenericCard>
      ) : null}
    </View>
  );
}
