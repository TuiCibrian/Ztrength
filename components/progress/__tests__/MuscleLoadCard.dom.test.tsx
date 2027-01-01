import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

import { MuscleLoadCard } from '@/components/progress/MuscleLoadCard';
import type { MuscleLoadSetDetail } from '@/database/repositories/MuscleLoadRepository';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import type { MuscleLoadEntry } from '@/utils/muscleLoad';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'workoutSession.kg') {
        return 'kg';
      }

      if (key === 'workoutSession.lb') {
        return 'lb';
      }

      if (key === 'workoutSession.repsShort') {
        return 'reps';
      }

      if (key === 'muscleLoad.load.sheetSetCount') {
        return `${String(options?.count)} sets`;
      }

      return key;
    },
    i18n: { language: 'en-US' },
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => () => null;

  return new Proxy({ __esModule: true }, { get: (_, name) => icon(String(name)) });
});
jest.mock('@/components/BodyHighlighter', () => ({
  __esModule: true,
  default: ({
    slugIntensities,
    onMusclePress,
  }: {
    slugIntensities: ReadonlyMap<string, number>;
    onMusclePress: (slug: string) => void;
  }) => (
    <div>
      {[...slugIntensities.keys()].map((slug) => (
        <button key={slug} onClick={() => onMusclePress(slug)}>
          {slug}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    subtitle,
    children,
  }: {
    title: string;
    subtitle?: string;
    children?: React.ReactNode;
  }) => (
    <div>
      <span>{title}</span>
      <span>{subtitle}</span>
      {children}
    </div>
  ),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US' }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => undefined,
}));

const NOW = Date.now();

const load = new Map<MuscleSlug, MuscleLoadEntry>([
  [
    'chest',
    {
      slug: 'chest',
      recentLoad: 3,
      weeklySets: 3,
      level: 1,
      weeklyStatus: 'below',
    },
  ],
]);

function detail(
  overrides: Partial<MuscleLoadSetDetail> & Pick<MuscleLoadSetDetail, 'exerciseName'>
): MuscleLoadSetDetail {
  return {
    performedAt: NOW,
    sessionId: 'session-1',
    muscles: [{ name: 'chest', role: 'primary' }],
    isWorkingSet: true,
    mechanicType: 'compound',
    exerciseId: overrides.exerciseName,
    reps: 8,
    weightKg: 0,
    durationS: null,
    distanceM: null,
    trackingType: 'weight_reps',
    workoutName: 'Push',
    ...overrides,
  };
}

describe('MuscleLoadCard set detail', () => {
  it('shows each set with what its tracking type stores', () => {
    const sets: MuscleLoadSetDetail[] = [
      detail({ exerciseName: 'Bench press', weightKg: 100, reps: 8 }),
      detail({ exerciseName: 'Plank', reps: 0, durationS: 90, trackingType: 'duration' }),
      detail({
        exerciseName: 'Pull-up',
        weightKg: 10,
        reps: 8,
        trackingType: 'bodyweight_weighted',
      }),
      detail({
        exerciseName: 'Dip',
        weightKg: 25,
        reps: 8,
        trackingType: 'bodyweight_assisted',
      }),
      detail({
        exerciseName: 'Rower',
        reps: 0,
        durationS: 1500,
        distanceM: 5000,
        trackingType: 'distance_duration',
      }),
    ];

    render(<MuscleLoadCard load={load} sets={sets} isLoading={false} />);

    fireEvent.click(screen.getByText('chest'));

    expect(screen.getByText('100 kg × 8')).toBeTruthy();
    expect(screen.getByText('1:30')).toBeTruthy();
    expect(screen.getByText('+10 kg × 8')).toBeTruthy();
    expect(screen.getByText('-25 kg × 8')).toBeTruthy();
    expect(screen.getByText('5 km · 25:00')).toBeTruthy();
  });
});
