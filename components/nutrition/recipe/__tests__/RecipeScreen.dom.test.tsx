import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RecipeScreen } from '@/components/nutrition/recipe/RecipeScreen';

jest.setTimeout(15000);

const mockPush = jest.fn();
const mockShowSnackbar = jest.fn();
const mockHandleError = jest.fn();
const mockHasRecipeInShoppingList = jest.fn(async () => false);
const mockAddRecipeToShoppingList = jest.fn(async () => ({}));
const mockReload = jest.fn(async () => {});
const mockLocked = { nutrition: false };
const mockDetailState: { current: unknown } = { current: { status: 'loading' } };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  useCloseAfterNestedModals: (close: () => void) => ({ closeAfterNested: close }),
  NestedModalScope: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('lucide-react-native', () => {
  const icon = () => null;
  return new Proxy(
    { __esModule: true },
    { get: (_target, key) => (key === '__esModule' ? true : icon) }
  );
});
jest.mock('@/services/mealPrep', () => ({
  mealPrep: {
    hasRecipeInShoppingList: () => mockHasRecipeInShoppingList(),
    addRecipeToShoppingList: (input: unknown) => mockAddRecipeToShoppingList(input),
  },
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: (...args: unknown[]) => mockShowSnackbar(...args) }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/hooks/useRecipeDetail', () => ({
  useRecipeDetail: () => ({ state: mockDetailState.current, reload: mockReload }),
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
jest.mock('@/hooks/useImageFailed', () => ({
  useImageFailed: () => ({ failed: false, onError: jest.fn() }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: () => ({
    isLocked: (scope: string) => scope === 'nutrition' && mockLocked.nutrition,
  }),
}));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: { children?: ReactNode }) =>
    mockLocked.nutrition ? <div data-testid="lock-cover">locked</div> : <>{children}</>,
}));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children, bottomBar }: { children?: ReactNode; bottomBar?: ReactNode }) => (
    <div>
      {children}
      <div data-testid="bottom-bar">{bottomBar}</div>
    </div>
  ),
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title, actions }: { title: string; actions?: ReactNode }) => (
    <header>
      <h1 data-testid="recipe-header-title">{title}</h1>
      {mockLocked.nutrition ? null : actions}
    </header>
  ),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
    variant,
  }: {
    label: string;
    onPress?: () => void;
    disabled?: boolean;
    variant?: string;
  }) => (
    <button
      type="button"
      disabled={disabled}
      data-variant={variant}
      onClick={onPress}
      aria-label={label}
    >
      {label}
    </button>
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
      data-testid={testID}
      disabled={disabled}
      onClick={onPress}
    />
  ),
}));
jest.mock('@/components/theme/HeaderMenuButton', () => ({
  HeaderMenuButton: ({
    accessibilityLabel,
    onPress,
  }: {
    accessibilityLabel: string;
    onPress: () => void;
  }) => <button type="button" aria-label={accessibilityLabel} onClick={onPress} />,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/EmptyStateCard', () => ({ EmptyStateCard: () => null }));
jest.mock('@/components/theme/ErrorStateCard', () => ({ ErrorStateCard: () => null }));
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
jest.mock('@/components/modals/CreateMealModal', () => ({
  CreateMealModal: ({ visible }: { visible: boolean }) =>
    visible ? <div data-testid="edit-modal" /> : null,
}));
jest.mock('@/components/nutrition/recipe/RecipeIngredientRow', () => ({
  RecipeIngredientList: ({ scale, nodes }: { scale: number; nodes: unknown[] }) => (
    <div data-testid="ingredient-list">{`scale:${scale} nodes:${nodes.length}`}</div>
  ),
}));

const readyData = {
  meal: {
    id: 'meal-1',
    name: 'Curry',
    recipeServingsCount: 3,
    totalMinutes: 35,
    difficulty: 'easy',
  },
  steps: [{ id: 's1', text: 'Simmer', timerSeconds: 300 }],
  ingredients: [{ kind: 'food', key: 'f1', name: 'Chicken', grams: 300, isDeleted: false }],
  nutrients: { calories: 900, protein: 60, carbs: 45, fat: 30, fiber: 4 },
  rawGrams: 600,
  referenceGrams: 600,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLocked.nutrition = false;
  mockDetailState.current = { status: 'ready', data: readyData };
  mockHasRecipeInShoppingList.mockResolvedValue(false);
});

describe('RecipeScreen', () => {
  it('opens showing its own saved servings count and unscaled ingredients', () => {
    mockDetailState.current = { status: 'loading' };
    const { rerender } = render(<RecipeScreen mealId="meal-1" />);
    expect(screen.queryByTestId('recipe-servings')).toBeNull();

    mockDetailState.current = { status: 'ready', data: readyData };
    rerender(<RecipeScreen mealId="meal-1" />);

    expect(screen.getByTestId('recipe-servings').textContent).toContain('"count":3');
    expect(screen.getByTestId('ingredient-list').textContent).toBe('scale:1 nodes:1');

    fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.servingsIncrease' }));
    expect(screen.getByTestId('recipe-servings').textContent).toContain('"count":4');
    expect(screen.getByTestId('ingredient-list').textContent).toBe(`scale:${4 / 3} nodes:1`);
  });

  it('hides the footer, menu and title with the nutrition lock on', () => {
    mockLocked.nutrition = true;
    render(<RecipeScreen mealId="meal-1" />);

    expect(screen.getByTestId('lock-cover')).toBeTruthy();
    expect(screen.getByTestId('recipe-header-title').textContent).toBe('');
    expect(screen.queryByRole('button', { name: 'food.recipe.detail.cook' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'food.recipe.detail.addToShoppingList' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'food.recipe.detail.menu' })).toBeNull();
    expect(screen.queryByText('Curry')).toBeNull();
  });

  it('shows the cook and shopping actions when unlocked and no longer explains cook mode', () => {
    render(<RecipeScreen mealId="meal-1" />);

    expect(screen.getByRole('button', { name: 'food.recipe.detail.cook' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'food.recipe.detail.addToShoppingList' })
    ).toBeTruthy();
    expect(screen.queryByText('food.recipe.detail.cookHint')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'food.recipe.detail.cook' }));
    expect(mockPush).toHaveBeenCalledWith('/app/nutrition/recipe-cook?id=meal-1&servings=3');
  });
});
