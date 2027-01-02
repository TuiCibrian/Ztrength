import { View } from 'react-native';

import { Chip } from '@/components/theme/Chip';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';

import { type PrepCook, PrepNote, type PrepShoppingItem, usePrepFormat } from './mealPrepUi';
import { ShoppingListBody } from './ShoppingListBody';

type ShoppingTabProps = {
  cooks: PrepCook[];
  selectedCooks: string[] | null;
  onToggleCook: (id: string) => void;
  onAllCooks: () => void;
  items: PrepShoppingItem[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onToggleItem: (item: PrepShoppingItem) => void;
  onEditItem: (item: PrepShoppingItem) => void;
  onMenu: () => void;
};

export function ShoppingTab({
  cooks,
  selectedCooks,
  onToggleCook,
  onAllCooks,
  items,
  loading,
  failed,
  onRetry,
  onToggleItem,
  onEditItem,
  onMenu,
}: ShoppingTabProps) {
  const { t, dayLabel } = usePrepFormat();

  return (
    <View className="gap-5">
      {cooks.length > 1 ? (
        <View className="gap-2">
          <SectionLabel>{t('meals.prep.shoppingFor')}</SectionLabel>
          <View className="flex-row flex-wrap gap-2">
            {cooks.map((cook) => (
              <Chip
                key={cook.id}
                role="checkbox"
                label={`${cook.name} · ${dayLabel(cook.date)}`}
                selected={selectedCooks === null || selectedCooks.includes(cook.id)}
                onPress={() => onToggleCook(cook.id)}
              />
            ))}
          </View>
          {selectedCooks !== null ? (
            <TextButton label={t('meals.prep.allCooks')} onPress={onAllCooks} />
          ) : null}
        </View>
      ) : null}
      {!failed && items.length > 0 ? (
        <View className="flex-row items-center justify-between gap-2">
          <SectionLabel>{t('meals.prep.shoppingList')}</SectionLabel>
          <View className="shrink-0">
            <HeaderMenuButton
              size="sm"
              accessibilityLabel={t('meals.prep.shoppingOptions')}
              onPress={onMenu}
              testID="shopping-list-menu"
            />
          </View>
        </View>
      ) : null}
      <ShoppingListBody
        items={items}
        loading={loading}
        failed={failed}
        onRetry={onRetry}
        onToggleItem={onToggleItem}
        onEditItem={onEditItem}
      />
      {items.length > 0 ? <PrepNote>{t('meals.prep.shoppingHelp')}</PrepNote> : null}
    </View>
  );
}
