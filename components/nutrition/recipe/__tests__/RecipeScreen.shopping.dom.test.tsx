import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RecipeScreen } from '@/components/nutrition/recipe/RecipeScreen';

jest.setTimeout(15000);

const mockAddRecipe = jest.fn(async (_input: unknown) => ({}));
const mockHasRecipeInShoppingList = jest.fn();
const mockShowSnackbar = jest.fn();
const mockHandleError = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: (close: () => void) => ({ closeAfterNested: close }),
  NestedModalScope: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (_target, key) => (key === '__esModule' ? true : icon) }
  );
});
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    addRecipeToShoppingList: (input: unknown) => mockAddRecipe(input),
    hasRecipeInShoppingList: () => mockHasRecipeInShoppingList(),
  },
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args) }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/hooks/useRecipeDetail', () => ({
  useRecipeDetail: () => ({
    state: {
      status: 'ready',
      data: {
        meal: { id: 'meal-1', name: 'Curry', recipeServingsCount: 2 },
        ingredients: [{ kind: 'food', key: 'f1', name: 'Rice', grams: 100, isDeleted: false }],
        steps: [],
        nutrients: { calories: 500, protein: 20, carbs: 60, fat: 15, fiber: 4 },
      },
    },
    reload: jest.fn(async () => {}),
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').resolveTheme('kinetic-scope', { isPlated: false }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (value: number) => `${value} kcal` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({ isLocked: () => false }),
}));
jest.mock('@/hooks/useImageFailed', () => ({
  useImageFailed: () => ({ failed: false, onError: jest.fn() }),
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children, bottomBar }: { children: ReactNode; bottomBar?: ReactNode }) => (
    <div>
      {children}
      {bottomBar}
    </div>
  ),
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  ),
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    loading,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    loading?: boolean;
  }) => (
    <button type="button" disabled={disabled || loading} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({ EmptyStateCard: () => null }));
jest.mock('@/components/theme/ErrorStateCard', () => ({ ErrorStateCard: () => null }));
jest.mock('@/components/theme/HeaderMenuButton', () => ({
  HeaderMenuButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => <button type="button" aria-label={accessibilityLabel} onClick={onPress} />,
}));
jest.mock('@/components/theme/IconButton', () => ({
  IconButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress?: () => void;
  }) => <button type="button" aria-label={accessibilityLabel} onClick={onPress} />,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({
  BottomPopUpMenu: ({
    visible,
    title,
    subtitle,
    items,
  }: {
    visible: boolean;
    title: string;
    subtitle?: string;
    items?: { title: string; onPress: () => void }[];
  }) =>
    visible ? (
      <div role="dialog" aria-label={title}>
        <span>{subtitle}</span>
        {items?.map((item) => (
          <button key={item.title} type="button" onClick={item.onPress}>
            {item.title}
          </button>
        ))}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/CreateMealModal', () => ({ CreateMealModal: () => null }));
jest.mock('@/components/nutrition/recipe/RecipeIngredientRow', () => ({
  RecipeIngredientList: () => null,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHasRecipeInShoppingList.mockResolvedValue(false);
});

it('adds a recipe once without asking', async () => {
  render(<RecipeScreen mealId="meal-1" />);
  fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.addToShoppingList' }));
  await waitFor(() =>
    expect(mockAddRecipe).toHaveBeenCalledWith({
      recipeId: 'meal-1',
      multiplier: 1,
      mode: 'replace',
    })
  );
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('asks to add up or replace when the recipe is already listed or planned to cook', async () => {
  mockHasRecipeInShoppingList.mockResolvedValue(true);
  const { unmount } = render(<RecipeScreen mealId="meal-1" />);
  fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.addToShoppingList' }));
  expect(await screen.findByRole('dialog')).toBeTruthy();
  expect(mockAddRecipe).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.addUp' }));
  await waitFor(() =>
    expect(mockAddRecipe).toHaveBeenCalledWith({
      recipeId: 'meal-1',
      multiplier: 1,
      mode: 'add',
    })
  );
  unmount();

  jest.clearAllMocks();
  mockHasRecipeInShoppingList.mockResolvedValue(true);
  render(<RecipeScreen mealId="meal-1" />);
  fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.addToShoppingList' }));
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.replace' }));
  await waitFor(() =>
    expect(mockAddRecipe).toHaveBeenCalledWith({
      recipeId: 'meal-1',
      multiplier: 1,
      mode: 'replace',
    })
  );
});
