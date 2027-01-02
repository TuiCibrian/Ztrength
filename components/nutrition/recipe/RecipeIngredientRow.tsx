import { BookOpen, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import {
  ingredientRowHasDivider,
  type RecipeIngredientNode,
  scaledRecipeAmount,
} from '@/utils/recipeDetail';

export function RecipeIngredientAmount({
  node,
  scale,
}: {
  node: RecipeIngredientNode;
  scale: number;
}) {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const scaledGrams = scaledRecipeAmount(node.grams, scale);
  const text =
    node.kind === 'food' && node.enteredUnit && node.enteredAmount
      ? `${formatRoundedDecimal(scaledRecipeAmount(node.enteredAmount, scale), 2)} ${t(VOLUME_UNIT_LABEL_KEYS[node.enteredUnit])}`
      : formatMass(scaledGrams);

  return <>{text}</>;
}

export function RecipeIngredientRow({
  node,
  scale,
  depth = 0,
  isLast = false,
  showNested = false,
  onOpenRecipe,
}: {
  node: RecipeIngredientNode;
  scale: number;
  depth?: number;
  isLast?: boolean;
  showNested?: boolean;
  onOpenRecipe?: (mealId: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const name =
    node.name || (node.kind === 'subrecipe' ? t('food.recipe.deletedName') : t('food.unknownFood'));
  const canOpen =
    node.kind === 'subrecipe' && !node.isDeleted && node.subrecipeMealId && onOpenRecipe;
  const hasNestedChildren = showNested && node.kind === 'subrecipe' && node.children.length > 0;
  const rowBody = (
    <View
      className={`flex-row items-center gap-3 py-3 ${ingredientRowHasDivider(isLast, hasNestedChildren) ? 'border-b border-border-light' : ''}`}
      style={{ paddingLeft: depth * 16 }}
    >
      {node.kind === 'subrecipe' ? (
        <BookOpen size={theme.iconSize.sm} color={theme.colors.accent.primary} />
      ) : null}
      <Text className="min-w-0 flex-1 text-sm text-text-primary">{name}</Text>
      <Text className="shrink-0 text-sm font-medium tabular-nums text-text-primary">
        <RecipeIngredientAmount node={node} scale={scale} />
      </Text>
      {canOpen ? (
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      ) : null}
    </View>
  );

  const childScale =
    node.kind === 'subrecipe' && node.referenceGrams > 0
      ? scaledRecipeAmount(node.grams, scale) / node.referenceGrams
      : 0;
  const nested =
    showNested && node.kind === 'subrecipe' && node.children.length > 0 ? (
      <View>
        {node.children.map((child, index) => (
          <RecipeIngredientRow
            key={child.key}
            node={child}
            scale={childScale}
            depth={depth + 1}
            isLast={index === node.children.length - 1}
            showNested={showNested}
            onOpenRecipe={onOpenRecipe}
          />
        ))}
      </View>
    ) : null;

  if (canOpen && node.kind === 'subrecipe') {
    return (
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('food.recipe.detail.openRecipe')}: ${name}`}
          onPress={() => onOpenRecipe?.(node.subrecipeMealId)}
          testID={`recipe-ingredient-${node.key}`}
        >
          {rowBody}
        </Pressable>
        {nested}
      </View>
    );
  }

  return (
    <View>
      {rowBody}
      {nested}
    </View>
  );
}

export function RecipeIngredientList({
  nodes,
  scale,
  showNested = false,
  onOpenRecipe,
}: {
  nodes: readonly RecipeIngredientNode[];
  scale: number;
  showNested?: boolean;
  onOpenRecipe?: (mealId: string) => void;
}) {
  return (
    <View>
      {nodes.map((node, index) => (
        <RecipeIngredientRow
          key={node.key}
          node={node}
          scale={scale}
          isLast={index === nodes.length - 1}
          showNested={showNested}
          onOpenRecipe={onOpenRecipe}
        />
      ))}
    </View>
  );
}
