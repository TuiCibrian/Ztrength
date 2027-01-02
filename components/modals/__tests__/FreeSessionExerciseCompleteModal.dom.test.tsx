/**
 * @jest-environment jsdom
 */

import { render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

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
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ countBothExerciseIds: new Set() }),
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

  it('shows 1395 kg for 90x10 and 82.5x6 instead of the stored estimated-strength volume', async () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const sets = [
      {
        id: 's1',
        logExerciseId: 'le1',
        exerciseId: 'ex-bench',
        weight: 90,
        reps: 10,
        repsInReserve: 0,
        setType: 'normal',
        completionStatus: 'performed',
      },
      {
        id: 's2',
        logExerciseId: 'le1',
        exerciseId: 'ex-bench',
        weight: 82.5,
        reps: 6,
        repsInReserve: 0,
        setType: 'normal',
        completionStatus: 'performed',
      },
      {
        id: 's3',
        logExerciseId: 'le1',
        exerciseId: 'ex-bench',
        weight: 40,
        reps: 10,
        repsInReserve: 0,
        setType: 'warmup',
        completionStatus: 'performed',
      },
    ] as unknown as EnrichedWorkoutLogSet[];

    const { container } = render(
      <FreeSessionExerciseCompleteModal
        visible
        onClose={jest.fn()}
        exerciseName="Bench Press"
        exerciseId="ex-bench"
        equipmentType="barbell"
        trackingType="weight_reps"
        sets={sets}
        units="metric"
        onAddNextExercise={jest.fn()}
        onFinishWorkout={jest.fn()}
      />
    );

    await waitFor(() => expect(container.textContent).toContain('1395'));
    expect(container.textContent).not.toContain('211');
  });

  it('uses the tracking type, body weight and effective load for the completed volume', async () => {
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
    const expected = (80 - 25) * 5;
    const wrongWithoutType = 25 * 5;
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

  it('adds body weight for weighted pull-ups and counts drop and failure sets but not warm-ups', async () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const sets = [
      {
        id: 'w',
        logExerciseId: 'le1',
        exerciseId: 'ex-pullup',
        weight: 0,
        reps: 10,
        repsInReserve: 0,
        setType: 'warmup',
        completionStatus: 'performed',
      },
      {
        id: 's1',
        logExerciseId: 'le1',
        exerciseId: 'ex-pullup',
        weight: 10,
        reps: 8,
        repsInReserve: 0,
        setType: 'normal',
        completionStatus: 'performed',
      },
      {
        id: 's2',
        logExerciseId: 'le1',
        exerciseId: 'ex-pullup',
        weight: 0,
        reps: 5,
        repsInReserve: 0,
        setType: 'drop_set',
        completionStatus: 'performed',
      },
      {
        id: 's3',
        logExerciseId: 'le1',
        exerciseId: 'ex-pullup',
        weight: 20,
        reps: 4,
        repsInReserve: 0,
        setType: 'failure',
        completionStatus: 'performed',
      },
    ] as unknown as EnrichedWorkoutLogSet[];

    const { container } = render(
      <FreeSessionExerciseCompleteModal
        visible
        onClose={jest.fn()}
        exerciseName="Pull-up"
        exerciseId="ex-pullup"
        equipmentType="bodyweight"
        trackingType="bodyweight_weighted"
        sets={sets}
        units="metric"
        onAddNextExercise={jest.fn()}
        onFinishWorkout={jest.fn()}
      />
    );

    const expected = 90 * 8 + 80 * 5 + 100 * 4;
    await waitFor(() => expect(container.textContent).toContain(String(expected)));
  });
});
