import { render } from '@testing-library/react';

import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@react-native-vector-icons/material-icons/static', () => ({
  __esModule: true,
  default: () => null,
}));

it('translates its heading', () => {
  const { getByText, queryByText } = render(<SelectedExerciseCard exerciseName="Press" />);

  expect(getByText('replaceExercise.selectedExercise')).toBeTruthy();
  expect(queryByText('Selected Exercise')).toBeNull();
});
