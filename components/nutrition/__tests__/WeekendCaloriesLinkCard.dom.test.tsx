import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import {
  WEEKEND_CALORIES_ROUTE,
  WeekendCaloriesLinkCard,
} from '@/components/nutrition/WeekendCaloriesLinkCard';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children?: unknown;
    onPress?: () => void;
    accessibilityLabel?: string;
  }) => (
    <div role="button" aria-label={accessibilityLabel} onClick={onPress}>
      {children as ReactNode}
    </div>
  ),
}));

describe('WeekendCaloriesLinkCard', () => {
  it('opens the weekend calories screen', () => {
    const onPress = jest.fn();
    render(<WeekendCaloriesLinkCard onPress={onPress} />);

    expect(WEEKEND_CALORIES_ROUTE).toBe('/app/nutrition/weekend-calories');
    expect(screen.getByText('weekendCalories.title')).toBeTruthy();
    expect(screen.getByText('weekendCalories.entryDescription')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'weekendCalories.title' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
