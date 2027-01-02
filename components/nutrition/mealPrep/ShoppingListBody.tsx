import { Pencil, Plus, ShoppingCart } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { CheckBoxIndicator } from '@/components/theme/CheckRadioBox';
import { IconButton } from '@/components/theme/IconButton';
import { TextButton } from '@/components/theme/TextButton';
import { useTheme } from '@/hooks/useTheme';
import { shoppingAmountsText } from '@/utils/shoppingAmounts';
import {
  inferShoppingCategory,
  SHOPPING_CATEGORY_IDS,
  SHOPPING_CATEGORY_LABEL_KEYS,
} from '@/utils/shoppingCategories';
import { formatShoppingUnit } from '@/utils/shoppingUnits';

import { PrepEmpty, type PrepShoppingItem, usePrepFormat } from './mealPrepUi';

type ShoppingItemRowProps = {
  item: PrepShoppingItem;
  isLast: boolean;
  onToggle: () => void;
  onEdit: () => void;
};

function ShoppingItemRow({ item, isLast, onToggle, onEdit }: ShoppingItemRowProps) {
  const { t, num } = usePrepFormat();
  const theme = useTheme();
  const amountText = shoppingAmountsText(item, num, (unit) => formatShoppingUnit(unit, t));
  const checkedStyle = item.checked
    ? { textDecorationLine: 'line-through' as const, opacity: 0.6 }
    : undefined;
  return (
    <View className={isLast ? '' : 'border-b border-border-light'}>
      <View className="flex-row items-center gap-2 py-2">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.checked }}
          accessibilityLabel={`${item.name} · ${amountText}`}
          onPress={onToggle}
          className="min-h-11 min-w-0 flex-1 flex-row items-center gap-3"
        >
          <CheckBoxIndicator checked={item.checked} checkedTone="success" />
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-medium text-text-primary"
              style={checkedStyle}
              numberOfLines={2}
            >
              {item.name}
            </Text>
            {item.sources.length > 0 ? (
              <Text className="text-sm text-text-secondary" style={checkedStyle} numberOfLines={2}>
                {item.sources.join(', ')}
              </Text>
            ) : null}
            {item.changed ? (
              <Text className="text-sm" style={{ color: theme.colors.status.warning }}>
                {t('meals.prep.shoppingChanged')}
              </Text>
            ) : null}
          </View>
          <Text
            className="shrink-0 text-right text-base font-semibold tabular-nums text-text-primary"
            numberOfLines={2}
          >
            {amountText}
          </Text>
        </Pressable>
        <IconButton
          icon={Pencil}
          variant="header"
          size="sm"
          accessibilityLabel={`${t('meals.prep.editItem')}: ${item.name}`}
          onPress={onEdit}
        />
      </View>
    </View>
  );
}

export type ShoppingListBodyProps = {
  items: PrepShoppingItem[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onToggleItem: (item: PrepShoppingItem) => void;
  onEditItem: (item: PrepShoppingItem) => void;
  onAddItem?: () => void;
};

export function ShoppingListBody({
  items,
  loading,
  failed,
  onRetry,
  onToggleItem,
  onEditItem,
  onAddItem,
}: ShoppingListBodyProps) {
  const { t } = usePrepFormat();
  const theme = useTheme();
  if (loading) {
    return (
      <View className="items-center py-8">
        <ActivityIndicator color={theme.colors.accent.primary} />
      </View>
    );
  }

  if (failed) {
    return (
      <View className="gap-2">
        <PrepEmpty icon={ShoppingCart} title={t('meals.prep.loadShoppingFailed')} />
        <TextButton label={t('meals.prep.retry')} onPress={onRetry} />
      </View>
    );
  }

  const grouped = SHOPPING_CATEGORY_IDS.map((category) => ({
    category,
    rows: items
      .filter((item) => (item.category ?? inferShoppingCategory(item.name)) === category)
      .sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name)),
  })).filter((group) => group.rows.length > 0);

  return (
    <View className="gap-3">
      {items.length === 0 ? (
        <PrepEmpty
          icon={ShoppingCart}
          title={t('meals.prep.emptyListTitle')}
          description={t('meals.prep.emptyList')}
        />
      ) : null}
      {grouped.map(({ category, rows }) => (
        <GenericCard key={category} variant="flat">
          <View className="p-4" testID={`shopping-category-${category}`}>
            <Text
              accessibilityRole="header"
              className="pb-1 text-base font-semibold text-text-primary"
            >
              {t(SHOPPING_CATEGORY_LABEL_KEYS[category])}
            </Text>
            {rows.map((item, index) => (
              <ShoppingItemRow
                key={item.id}
                item={item}
                isLast={index === rows.length - 1}
                onToggle={() => onToggleItem(item)}
                onEdit={() => onEditItem(item)}
              />
            ))}
          </View>
        </GenericCard>
      ))}
      {onAddItem ? (
        <Button
          label={t('meals.prep.addSomethingElse')}
          icon={Plus}
          variant="secondary"
          size="md"
          width="full"
          onPress={onAddItem}
          testID="shopping-add-item"
        />
      ) : null}
    </View>
  );
}
