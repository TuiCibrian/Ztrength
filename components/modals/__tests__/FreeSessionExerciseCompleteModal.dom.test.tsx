/**
 * @jest-environment jsdom
 */

import { render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { calculateExerciseVolume } from '@/utils/workoutCalculator';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getUserBodyWeightKgForVolume: () => Promise.resolve(80) },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label }: { label: string }) => <button>{label}</button>,
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => require('react').createElement('svg', { 'data-icon': name });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

const imageUrl = 'https://example.com/bench.jpg';

describe('FreeSessionExerciseCompleteModal', () => {
  it.each([
    ['flat', THEMES['kinetic-depth']],
    ['plated', THEMES['kinetic-retro']],
  ])('shows the exercise photo on the %s skin', async (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    const { container } = render(
      <FreeSessionExerciseCompleteModal
        visible
        onClose={jest.fn()}
        exerciseName="Bench Press"
        exerciseId="ex-bench"
        sets={[]}
        units="metric"
        exerciseImageUrl={imageUrl}
        onAddNextExercise={jest.fn()}
        onFinishWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(container.querySelector(`img[src="${imageUrl}"]`)).not.toBeNull());
  });

  it('uses the tracking type and effective load for the completed volume', async () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const sets = [
      {
        id: 's1',
        logExerciseId: 'le1',
        exerciseId: 'ex-assisted',
        weight: 25,
        reps: 5,
        repsInReserve: 0,
        setType: 'normal',
        completionStatus: 'performed',
      },
    ] as unknown as EnrichedWorkoutLogSet[];
    const expected = calculateExerciseVolume(
      [{ weight: 25, reps: 5, repsInReserve: 0 }],
      { equipmentType: 'bodyweight', trackingType: 'bodyweight_assisted' },
      80
    );
    const wrongWithoutType = calculateExerciseVolume(
      [{ weight: 25, reps: 5, repsInReserve: 0 }],
      { equipmentType: 'bodyweight' },
      80
    );
    expect(expected).not.toBe(wrongWithoutType);

    const { container } = render(
      <FreeSessionExerciseCompleteModal
        visible
        onClose={jest.fn()}
        exerciseName="Assisted Dip"
        exerciseId="ex-assisted"
        equipmentType="bodyweight"
        trackingType="bodyweight_assisted"
        sets={sets}
        units="metric"
        onAddNextExercise={jest.fn()}
        onFinishWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(container.textContent).toContain(String(expected)));
    expect(container.textContent).not.toContain(String(wrongWithoutType));
  });
});
