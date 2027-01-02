import { type ShoppingAmount, shoppingAmountsText } from '@/utils/shoppingAmounts';

export type ShareableShoppingItem = {
  name: string;
  quantity: number;
  unit: string;
  amounts?: readonly ShoppingAmount[];
  checked: boolean;
};

type ShoppingListMessageInput = {
  title: string;
  items: readonly ShareableShoppingItem[];
  formatQuantity: (value: number) => string;
  unitLabel: (unit: string) => string;
};

export function buildShoppingListMessage({
  title,
  items,
  formatQuantity,
  unitLabel,
}: ShoppingListMessageInput): string | null {
  const lines = items
    .filter((item) => !item.checked)
    .map((item) => {
      const amount = shoppingAmountsText(item, formatQuantity, unitLabel);
      return `• ${item.name} (${amount})`;
    });

  if (lines.length === 0) {
    return null;
  }

  return [title, '', ...lines].join('\n');
}
