import { AlertTriangle, Check, type LucideIcon, Minus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { blurFilter } from '@/utils/blurFilter';
import type {
  FoodRatingFigures,
  FoodRatingItem,
  FoodRatingLevel,
  FoodRatingMissing,
  FoodRatingNutrient,
  FoodRatingReason,
  FoodRatingResult,
  FoodRatingVerdict,
} from '@/utils/foodRating';

const NUTRIENT_LABEL_KEYS: Record<FoodRatingNutrient, string> = {
  protein: 'food.foodDetails.rating.nutrients.protein',
  fiber: 'food.foodDetails.rating.nutrients.fiber',
  fat: 'food.foodDetails.rating.nutrients.fat',
  saturatedFat: 'food.foodDetails.rating.nutrients.saturatedFat',
  sugars: 'food.foodDetails.rating.nutrients.sugars',
  salt: 'food.foodDetails.rating.nutrients.salt',
};

const MISSING_LABEL_KEYS: Record<FoodRatingMissing, string> = {
  energy: 'food.foodDetails.rating.nutrients.energy',
  protein: 'food.foodDetails.rating.nutrients.protein',
  saturatedFat: 'food.foodDetails.rating.nutrients.saturatedFat',
  sugars: 'food.foodDetails.rating.nutrients.sugars',
  salt: 'food.foodDetails.rating.nutrients.salt',
};

const HIGH_IN_KEYS: Record<FoodRatingNutrient, string> = {
  protein: 'food.foodDetails.rating.reasons.highInProtein',
  fiber: 'food.foodDetails.rating.reasons.highInFiber',
  fat: 'food.foodDetails.rating.reasons.highInFat',
  saturatedFat: 'food.foodDetails.rating.reasons.highInSaturatedFat',
  sugars: 'food.foodDetails.rating.reasons.highInSugars',
  salt: 'food.foodDetails.rating.reasons.highInSalt',
};

const VERDICT_KEYS: Record<FoodRatingVerdict, string> = {
  good: 'food.foodDetails.rating.verdict.good',
  moderation: 'food.foodDetails.rating.verdict.moderation',
  watch: 'food.foodDetails.rating.verdict.watch',
};

type FoodRatingCardProps = {
  rating: FoodRatingResult;
  blurred?: boolean;
};

function reasonText(reason: FoodRatingReason, t: (key: string) => string): string {
  if (reason.kind === 'proteinGoal') {
    return t('food.foodDetails.rating.reasons.proteinGoal');
  }

  if (reason.kind === 'lowInWatch') {
    return t('food.foodDetails.rating.reasons.lowInWatch');
  }

  if (reason.kind === 'noHigh') {
    return t('food.foodDetails.rating.reasons.noHigh');
  }

  return t(HIGH_IN_KEYS[reason.nutrient]);
}

function useLevelColor() {
  const theme = useTheme();

  return (level: FoodRatingLevel, favour: boolean) => {
    if (favour) {
      return theme.colors.status.green;
    }

    return level === 'high' ? theme.colors.status.error : theme.colors.status.amber;
  };
}

function RatingRow({
  item,
  favour,
  blurred,
}: {
  item: FoodRatingItem;
  favour: boolean;
  blurred: boolean;
}) {
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const displayFont = useDisplayFont();
  const levelColor = useLevelColor();
  const figure =
    item.nutrient === 'protein' && item.percentOfEnergy !== undefined
      ? t('food.foodDetails.rating.figures.percentOfEnergy', {
          value: formatInteger(Math.round(item.percentOfEnergy)),
        })
      : t('food.foodDetails.rating.figures.gramsPer100g', {
          value: formatRoundedDecimal(item.grams, 1),
        });

  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-medium text-text-primary" style={displayFont}>
          {t(NUTRIENT_LABEL_KEYS[item.nutrient])}
        </Text>
        <Text className="text-xs text-text-secondary" style={blurred ? blurFilter(4) : undefined}>
          {figure}
        </Text>
      </View>
      <Text
        className="flex-none text-xs font-semibold"
        style={[{ color: levelColor(item.level, favour) }, displayFont]}
      >
        {t(`food.foodDetails.rating.levels.${item.nutrient}.${item.level}`)}
      </Text>
    </View>
  );
}

function RatingSection({
  titleKey,
  items,
  favour,
  blurred,
}: {
  titleKey: string;
  items: FoodRatingItem[];
  favour: boolean;
  blurred: boolean;
}) {
  const displayFont = useDisplayFont();
  const { t } = useTranslation();

  return (
    <GenericCard variant="flat">
      <View className="gap-2 p-4">
        <Text className="text-sm font-semibold text-text-secondary" style={displayFont}>
          {t(titleKey)}
        </Text>
        {items.map((item) => (
          <RatingRow key={item.nutrient} item={item} favour={favour} blurred={blurred} />
        ))}
      </View>
    </GenericCard>
  );
}

function FigureCell({ label, value, blurred }: { label: string; value: string; blurred: boolean }) {
  const displayFont = useDisplayFont();

  return (
    <View className="min-w-0 flex-1">
      <Text className="text-xs text-text-secondary">{label}</Text>
      <Text
        className="text-lg font-semibold text-text-primary"
        style={[displayFont, blurred ? blurFilter(4) : undefined]}
      >
        {value}
      </Text>
    </View>
  );
}

function Per100gSection({ figures, blurred }: { figures: FoodRatingFigures; blurred: boolean }) {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const grams = (value: number | undefined) =>
    value === undefined
      ? t('food.notAvailable')
      : t('common.weightFormatG', { value: formatRoundedDecimal(value, 1) });

  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4">
        <Text className="text-sm font-semibold text-text-secondary">
          {t('food.foodDetails.rating.per100g')}
        </Text>
        <View className="gap-3">
          <View className="flex-row gap-2">
            <FigureCell
              label={t('food.foodDetails.rating.nutrients.energy')}
              value={
                figures.energyKcal === undefined
                  ? t('food.notAvailable')
                  : formatEnergyWithUnit(figures.energyKcal)
              }
              blurred={blurred}
            />
            <FigureCell
              label={t('food.foodDetails.rating.nutrients.protein')}
              value={grams(figures.proteinG)}
              blurred={blurred}
            />
          </View>
          <View className="flex-row gap-2">
            <FigureCell
              label={t('food.foodDetails.rating.nutrients.carbs')}
              value={grams(figures.carbsG)}
              blurred={blurred}
            />
            <FigureCell
              label={t('food.foodDetails.rating.nutrients.fat')}
              value={grams(figures.fatG)}
              blurred={blurred}
            />
          </View>
        </View>
      </View>
    </GenericCard>
  );
}

export function FoodRatingCard({ rating, blurred = false }: FoodRatingCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayFont = useDisplayFont();

  if (rating.status === 'notRatable') {
    return null;
  }

  if (rating.status === 'missing') {
    const missingNames = rating.missing
      .map((nutrient) => t(MISSING_LABEL_KEYS[nutrient]))
      .reduce((first, second) => t('common.joinBullet', { first, second }));

    return (
      <View className="mt-4 gap-3">
        <GenericCard variant="flat">
          <View className="flex-row items-center gap-2 p-4">
            <AlertTriangle size={theme.iconSize.sm} color={theme.colors.status.warning} />
            <Text className="min-w-0 flex-1 text-sm text-text-secondary">
              {t('food.foodDetails.rating.missing', { nutrients: missingNames })}
            </Text>
          </View>
        </GenericCard>
        {rating.inFavour.length > 0 ? (
          <RatingSection
            titleKey="food.foodDetails.rating.inFavour"
            items={rating.inFavour}
            favour
            blurred={blurred}
          />
        ) : null}
        {rating.toWatch.length > 0 ? (
          <RatingSection
            titleKey="food.foodDetails.rating.toWatch"
            items={rating.toWatch}
            favour={false}
            blurred={blurred}
          />
        ) : null}
        <Per100gSection figures={rating.figures} blurred={blurred} />
      </View>
    );
  }

  const verdict = rating.verdict;
  let verdictColor = theme.colors.status.error;
  let VerdictIcon: LucideIcon = AlertTriangle;
  if (verdict === 'good') {
    verdictColor = theme.colors.status.green;
    VerdictIcon = Check;
  } else if (verdict === 'moderation') {
    verdictColor = theme.colors.status.amber;
    VerdictIcon = Minus;
  }

  const verdictBackground = addOpacityToHex(verdictColor, 0.2);

  return (
    <View className="mt-4 gap-3">
      <GenericCard variant="flat">
        <View className="flex-row items-center gap-3.5 p-4">
          <View
            testID="food-rating-verdict-tile"
            className="items-center justify-center rounded-card"
            style={{
              backgroundColor: verdictBackground,
              height: theme.size['14'],
              width: theme.size['14'],
            }}
          >
            <VerdictIcon size={theme.iconSize['2xl']} color={verdictColor} strokeWidth={2.5} />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
              {t(VERDICT_KEYS[verdict])}
            </Text>
            <Text className="text-sm text-text-secondary">{reasonText(rating.reason, t)}</Text>
          </View>
        </View>
      </GenericCard>
      {rating.inFavour.length > 0 ? (
        <RatingSection
          titleKey="food.foodDetails.rating.inFavour"
          items={rating.inFavour}
          favour
          blurred={blurred}
        />
      ) : null}
      {rating.toWatch.length > 0 ? (
        <RatingSection
          titleKey="food.foodDetails.rating.toWatch"
          items={rating.toWatch}
          favour={false}
          blurred={blurred}
        />
      ) : null}
      <Per100gSection figures={rating.figures} blurred={blurred} />
    </View>
  );
}
