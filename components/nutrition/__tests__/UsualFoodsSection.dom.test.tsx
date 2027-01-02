import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { UsualFoodsSection } from '@/components/nutrition/UsualFoodsSection';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';
import { showUndoSnackbar } from '@/utils/undoSnackbar';
import type { UsualFoodChoices } from '@/utils/usualFoods';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LOCALE_MAP: { 'en-US': require('date-fns/locale').enUS },
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: () => ({ subscribe: () => ({ unsubscribe: jest.fn() }) }) },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params: Record<string, unknown> = {}) => {
      if (key === 'foodSearch.usual.title.dinner') return 'TITLE_DINNER';
      if (key === 'foodSearch.usual.titleWeekday.dinner') return `TITLE_WEEKDAY:${params.weekday}`;
      if (key === 'foodSearch.usual.weekdays.thursday') return 'THURSDAYS';
      if (key === 'foodSearch.usual.together') return 'TOGETHER';
      if (key === 'foodSearch.usual.recent') return 'RECENT';
      if (key === 'foodSearch.usual.listJoin') return `${params.head} & ${params.last}`;
      if (key === 'foodSearch.usual.amountEnergy') return `${params.amount} / ${params.energy}`;
      if (key === 'food.externalLog.review.foodCount') return `${params.count} foods`;
      if (key === 'foodSearch.usual.addNamed') return `ADD:${params.name}`;
      if (key === 'foodSearch.usual.added') return `ADDED:${params.name}`;
      if (key === 'foodSearch.usual.addError') return 'ADD_ERROR';
      if (key === 'food.foodDetails.serving') return 'servings';
      if (key === 'food.generic') return 'Food';
      if (key === 'meals.untitledMeal') return 'Meal';
      if (key === 'foodSearch.noRecentFoods') return 'NO_RECENT';
      return key;
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams} g` }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => `${value}` }),
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { logUsualChoice: jest.fn(), deleteNutritionLogsBatch: jest.fn() },
}));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/utils/undoSnackbar', () => ({ showUndoSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const choices: UsualFoodChoices = {
  hasEnoughHistory: true,
  weekday: 4,
  weekdayDecides: false,
  usual: [
    {
      key: 'usual:chicken',
      kind: 'food',
      foodId: 'chicken',
      name: 'Chicken',
      amount: 120,
      perServing: false,
      gramWeight: 120,
      calories: 240,
    },
  ],
  together: [
    {
      key: 'together:set:chicken|rice',
      kind: 'foods',
      foodIds: ['chicken', 'rice'],
      names: ['Chicken', 'Rice'],
      entries: [],
      foodCount: 3,
      calories: 522,
    },
  ],
  recent: [
    {
      key: 'recent:banana',
      kind: 'food',
      foodId: 'banana',
      name: '',
      amount: 118,
      perServing: false,
      gramWeight: 118,
      calories: 105,
    },
  ],
};

function renderSection(overrides: Partial<React.ComponentProps<typeof UsualFoodsSection>> = {}) {
  const props = {
    choices,
    mealType: 'dinner' as const,
    logDate: new Date(2027, 0, 7),
    onLogged: jest.fn(),
    onFirstNutritionLog: jest.fn(),
    ...overrides,
  };
  const view = render(<UsualFoodsSection {...props} />);
  return { ...view, props };
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('draws the usual, together and recent cards with localized titles and amounts', () => {
  renderSection();

  expect(screen.getByText('TITLE_DINNER')).toBeTruthy();
  expect(screen.getByText('Chicken')).toBeTruthy();
  expect(screen.getByText('120 g / 240 kcal')).toBeTruthy();
  expect(screen.getByText('TOGETHER')).toBeTruthy();
  expect(screen.getByText('Chicken & Rice')).toBeTruthy();
  expect(screen.getByText('3 foods / 522 kcal')).toBeTruthy();
  expect(screen.getByText('RECENT')).toBeTruthy();
  expect(screen.getByText('Food')).toBeTruthy();
});

it('does not repeat above foods in Recent and hides the block when nothing is left', () => {
  const chicken = choices.usual[0];
  const onlyDuplicates: UsualFoodChoices = {
    ...choices,
    recent: [{ ...chicken, key: 'recent:chicken' }],
  };
  const first = renderSection({ choices: onlyDuplicates });
  expect(screen.queryByText('RECENT')).toBeNull();
  first.unmount();

  renderSection({
    choices: {
      ...choices,
      recent: [{ ...chicken, key: 'recent:chicken' }, ...choices.recent],
    },
  });
  expect(screen.getByText('RECENT')).toBeTruthy();
  expect(screen.getAllByText('Chicken')).toHaveLength(1);
  expect(screen.getByText('Food')).toBeTruthy();
});

it('names the weekday in the title only when the weekday decides', () => {
  renderSection({ choices: { ...choices, weekdayDecides: true } });

  expect(screen.getByText('TITLE_WEEKDAY:THURSDAYS')).toBeTruthy();
  expect(screen.queryByText('TITLE_DINNER')).toBeNull();
});

it('hides energy values in intuitive mode and draws nothing when there is no history', () => {
  renderSection({ intuitiveEatingMode: true });
  expect(screen.getByText('120 g')).toBeTruthy();
  expect(screen.queryByText('120 g / 240 kcal')).toBeNull();
  expect(screen.getByText('3 foods')).toBeTruthy();

  renderSection({
    choices: { ...choices, usual: [], together: [], recent: [] },
    intuitiveEatingMode: false,
  });
  expect(screen.getByText('NO_RECENT')).toBeTruthy();
});

it('adds one tap with the chosen amount, marks the row and undoes the new rows', async () => {
  const created = [{ id: 'log-1' }, { id: 'log-2' }];
  let finish!: (value: typeof created) => void;
  const log = NutritionService.logUsualChoice as jest.Mock;
  log.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const { props } = renderSection();

  const add = screen.getByRole('button', { name: 'ADD:Chicken' });
  fireEvent.click(add);
  fireEvent.click(add);
  expect(log).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith(
    choices.usual[0],
    expect.objectContaining({ mealType: 'dinner', date: props.logDate })
  );

  await act(async () => finish(created));

  expect(props.onLogged).toHaveBeenCalledTimes(1);
  expect(props.onFirstNutritionLog).toHaveBeenCalledTimes(1);
  const button = screen.getByRole('button', { name: 'ADD:Chicken' });
  expect(button.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(button);
  expect(log).toHaveBeenCalledTimes(1);
  expect(showUndoSnackbar).toHaveBeenCalledWith(
    expect.objectContaining({ message: 'ADDED:Chicken' })
  );

  await act(async () => {
    await jest.mocked(showUndoSnackbar).mock.calls[0][0].undo();
  });
  expect(NutritionService.deleteNutritionLogsBatch).toHaveBeenCalledWith(created);
  expect(props.onLogged).toHaveBeenCalledTimes(2);
  log.mockResolvedValueOnce([{ id: 'again' }]);
  fireEvent.click(screen.getByRole('button', { name: 'ADD:Chicken' }));
  await waitFor(() => expect(log).toHaveBeenCalledTimes(2));
});

it('keeps the row addable after a failure', async () => {
  const log = NutritionService.logUsualChoice as jest.Mock;
  log.mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce([{ id: 'ok' }]);
  const { props } = renderSection();

  fireEvent.click(screen.getByRole('button', { name: 'ADD:Chicken' }));
  await waitFor(() => expect(handleError).toHaveBeenCalled());

  expect(showUndoSnackbar).not.toHaveBeenCalled();
  expect(props.onLogged).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'ADD:Chicken' }));
  await waitFor(() => expect(props.onLogged).toHaveBeenCalled());
});
