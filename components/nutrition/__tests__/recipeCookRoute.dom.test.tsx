import { render, screen } from '@testing-library/react';

import RecipeCookRoute from '@/app/app/nutrition/recipe-cook';

const mockParams: { current: Record<string, string | undefined> } = { current: {} };

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('@/components/nutrition/recipe/RecipeCookScreen', () => ({
  RecipeCookScreen: ({
    mealId,
    servingsParam,
    stepParam,
  }: {
    mealId: string;
    servingsParam?: string;
    stepParam?: string;
  }) => <div>{`${mealId}|${servingsParam ?? ''}|${stepParam ?? ''}`}</div>,
}));

describe('recipe cook route', () => {
  it('passes the meal, servings and step from a timer notification', () => {
    mockParams.current = { id: 'meal-1', servings: '4', step: '2' };
    render(<RecipeCookRoute />);
    expect(screen.getByText('meal-1|4|2')).toBeTruthy();
  });

  it('opens at the first step without servings when none are given', () => {
    mockParams.current = { id: 'meal-1' };
    render(<RecipeCookRoute />);
    expect(screen.getByText('meal-1||')).toBeTruthy();
  });

  it('still renders the not found screen with no meal id', () => {
    mockParams.current = {};
    render(<RecipeCookRoute />);
    expect(screen.getByText('||')).toBeTruthy();
  });
});
