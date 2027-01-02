import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ShoppingListScreen } from '@/components/nutrition/mealPrep/ShoppingListScreen';

jest.setTimeout(15000);

const mockShoppingList = jest.fn();
const mockSubscribe = jest.fn(() => () => {});
const mockSaveShoppingItem = jest.fn(async (_input: unknown) => {});
const mockClearChecked = jest.fn(async () => {});
const mockClearList = jest.fn();
const mockRestore = jest.fn(async (_token: unknown) => {});
const mockShareText = jest.fn(async (_message: string) => ({}));
const mockUndo = jest.fn();
const mockHandleError = jest.fn();
let mockNutritionLocked = false;

jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (_target, key) => (key === '__esModule' ? true : icon) }
  );
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').resolveTheme('kinetic-scope', { isPlated: false }),
}));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: (message: string) => mockShareText(message) }),
}));
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    shoppingList: () => mockShoppingList(),
    subscribe: (...args: []) => mockSubscribe(...args),
    saveShoppingItem: (input: unknown) => mockSaveShoppingItem(input),
    clearCheckedShoppingItems: () => mockClearChecked(),
    clearShoppingList: () => mockClearList(),
    restoreClearedShoppingList: (token: unknown) => mockRestore(token),
  },
}));
jest.mock('@/utils/undoSnackbar', () => ({
  showUndoSnackbar: (props: unknown) => mockUndo(props),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/components/nutrition/mealPrep/mealPrepUi', () => ({
  usePrepFormat: () => ({
    t: (key: string) => key,
    num: (value: number) => String(value),
  }),
  PrepEmpty: ({ title, description }: { title: string; description?: string }) => (
    <div>
      <span>{title}</span>
      {description ? <span>{description}</span> : null}
    </div>
  ),
}));
jest.mock('@/components/nutrition/mealPrep/MealPrepForms', () => ({
  ShoppingItemForm: ({
    item,
    onClose,
    onSaved,
  }: {
    item?: { name: string };
    onClose: () => void;
    onSaved: () => void;
  }) => (
    <div data-testid="shopping-item-form">
      <span>{item?.name ?? 'new-item'}</span>
      <button type="button" onClick={onClose}>
        close-form
      </button>
      <button type="button" onClick={onSaved}>
        save-form
      </button>
    </div>
  ),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  ),
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
    disabled,
    testID,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      disabled={disabled}
      data-testid={testID}
      onClick={onPress}
    />
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button type="button" disabled={disabled} data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/TextButton', () => ({
  TextButton: ({
    label,
    onPress,
    disabled,
    testID,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
  }) => (
    <button type="button" disabled={disabled} data-testid={testID} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/CheckRadioBox', () => ({
  CheckBoxIndicator: ({ checked, checkedTone }: { checked: boolean; checkedTone?: string }) => (
    <span data-testid="checkbox-indicator" data-checked={String(checked)} data-tone={checkedTone} />
  ),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => mockNutritionLocked, pending: false }),
}));

const items = [
  {
    id: 'food-chicken',
    name: 'Chicken',
    quantity: 700,
    unit: 'g',
    checked: false,
    manual: false,
    sources: ['Curry', 'Fajitas'],
    category: 'meat_fish',
  },
  {
    id: 'food-milk',
    name: 'Milk',
    quantity: 200,
    unit: 'ml',
    checked: true,
    manual: false,
    sources: ['Curry'],
    category: 'dairy',
  },
  {
    id: 'food-bread',
    name: 'Bread',
    quantity: 2,
    unit: 'pcs',
    checked: false,
    manual: true,
    sources: [],
    category: 'pantry',
  },
  {
    id: 'food-rice',
    name: 'Rice',
    quantity: 600,
    unit: 'g',
    checked: true,
    manual: false,
    sources: ['Curry'],
    category: 'pantry',
  },
  {
    id: 'food-coconut',
    name: 'Coconut milk',
    quantity: 200,
    unit: 'ml',
    amounts: [
      { quantity: 200, unit: 'ml' },
      { quantity: 2, unit: 'pcs' },
    ],
    checked: false,
    manual: false,
    sources: ['Curry'],
    category: 'pantry',
  },
];

async function renderScreen() {
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<ShoppingListScreen />);
  });
  await screen.findByText('Chicken');
  return view;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNutritionLocked = false;
  mockShoppingList.mockResolvedValue(items);
  mockClearList.mockResolvedValue({
    previousOverrides: [{ rowId: 'row-1', data: null }],
    recipes: [],
  });
});

it('groups by category in order, shows recipes and amounts, and puts ticked rows last', async () => {
  await renderScreen();

  expect(screen.getByText('700 meals.prep.shoppingUnits.g')).toBeTruthy();
  expect(screen.getByText('Curry, Fajitas')).toBeTruthy();
  expect(
    screen.getByText('200 meals.prep.shoppingUnits.ml + 2 meals.prep.shoppingUnits.pcs')
  ).toBeTruthy();
  expect(screen.getByText('meals.prep.shoppingCategories.meat_fish')).toBeTruthy();
  expect(screen.getByText('meals.prep.shoppingCategories.dairy')).toBeTruthy();
  const pantry = screen.getByTestId('shopping-category-pantry');
  const checkboxes = within(pantry).getAllByRole('checkbox');
  expect(checkboxes.map((box) => box.getAttribute('aria-label'))).toEqual([
    'Bread · 2 meals.prep.shoppingUnits.pcs',
    'Coconut milk · 200 meals.prep.shoppingUnits.ml + 2 meals.prep.shoppingUnits.pcs',
    'Rice · 600 meals.prep.shoppingUnits.g',
  ]);
  expect(
    within(screen.getByTestId('shopping-category-pantry'))
      .getAllByTestId('checkbox-indicator')
      .map((node) => node.getAttribute('data-checked'))
  ).toEqual(['false', 'false', 'true']);
  expect(
    within(screen.getByTestId('shopping-category-pantry'))
      .getAllByTestId('checkbox-indicator')
      .map((node) => node.getAttribute('data-tone'))
  ).toEqual(['success', 'success', 'success']);
  expect(screen.getByTestId('shopping-add-item').textContent).toBe('meals.prep.addSomethingElse');
});

it('toggles an item and opens the add and edit forms', async () => {
  await renderScreen();
  fireEvent.click(
    screen.getByRole('checkbox', { name: 'Chicken · 700 meals.prep.shoppingUnits.g' })
  );
  await waitFor(() =>
    expect(mockSaveShoppingItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'food-chicken', checked: true })
    )
  );

  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.editItem: Chicken' }));
  expect(screen.getByTestId('shopping-item-form').textContent).toContain('Chicken');
  fireEvent.click(screen.getByRole('button', { name: 'save-form' }));
  expect(screen.queryByTestId('shopping-item-form')).toBeNull();

  fireEvent.click(screen.getByTestId('shopping-add-item'));
  expect(screen.getByTestId('shopping-item-form').textContent).toContain('new-item');
});

it('closes the item form while the nutrition area is locked and does not reopen it', async () => {
  const { rerender } = await renderScreen();
  fireEvent.click(screen.getByTestId('shopping-add-item'));
  expect(screen.getByTestId('shopping-item-form')).toBeTruthy();

  mockNutritionLocked = true;
  rerender(<ShoppingListScreen />);
  expect(screen.queryByTestId('shopping-item-form')).toBeNull();

  mockNutritionLocked = false;
  rerender(<ShoppingListScreen />);
  await waitFor(() => expect(screen.getByText('Chicken')).toBeTruthy());
  expect(screen.queryByTestId('shopping-item-form')).toBeNull();
});

it('shares, clears ticked items and clears all with undo', async () => {
  await renderScreen();

  fireEvent.click(screen.getByTestId('shopping-list-share'));
  await waitFor(() =>
    expect(mockShareText).toHaveBeenCalledWith(
      'meals.prep.shoppingList\n\n• Chicken (700 meals.prep.shoppingUnits.g)\n• Bread (2 meals.prep.shoppingUnits.pcs)\n• Coconut milk (200 meals.prep.shoppingUnits.ml + 2 meals.prep.shoppingUnits.pcs)'
    )
  );

  fireEvent.click(screen.getByTestId('shopping-clear-ticked'));
  await waitFor(() => expect(mockClearChecked).toHaveBeenCalledTimes(1));
  await waitFor(() =>
    expect((screen.getByTestId('shopping-clear-all') as HTMLButtonElement).disabled).toBe(false)
  );

  fireEvent.click(screen.getByTestId('shopping-clear-all'));
  await waitFor(() => expect(mockUndo).toHaveBeenCalledTimes(1));
  const undoProps = mockUndo.mock.calls[0][0] as {
    message: string;
    undo: () => Promise<void>;
  };
  expect(undoProps.message).toBe('meals.prep.clearedList');
  await act(async () => {
    await undoProps.undo();
  });
  expect(mockRestore).toHaveBeenCalledWith(
    expect.objectContaining({ previousOverrides: [{ rowId: 'row-1', data: null }] })
  );
});

it('shows the empty state with the add button', async () => {
  mockShoppingList.mockResolvedValueOnce([]);
  await act(async () => {
    render(<ShoppingListScreen />);
  });
  await screen.findByText('meals.prep.emptyListTitle');
  expect(screen.getByTestId('shopping-add-item')).toBeTruthy();
});

it('shows the failed state and retries', async () => {
  mockShoppingList.mockRejectedValueOnce(new Error('offline'));
  await act(async () => {
    render(<ShoppingListScreen />);
  });
  expect(await screen.findByText('meals.prep.loadShoppingFailed')).toBeTruthy();
  mockShoppingList.mockResolvedValueOnce(items);
  fireEvent.click(screen.getByRole('button', { name: 'meals.prep.retry' }));
  expect(await screen.findByText('Chicken')).toBeTruthy();
});
