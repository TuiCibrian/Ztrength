import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import type { TemplateRecommendation } from '@/database/services/WorkoutProgressionService';
import type { Units } from '@/constants/settings';

import { WorkoutRecommendationList } from '../WorkoutRecommendationList';

let mockWeightUnits: Units = 'metric';
let mockDistanceUnits: Units = 'metric';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (key === 'common.joinDot') {
        return `${options?.first} · ${options?.second}`;
      }

      if (key === 'trainingFlow.lastTimeList') {
        return `Last time: ${options?.sets}`;
      }

      if (key === 'workoutSession.repsShort') {
        return 'reps';
      }

      if (key === 'workoutSession.kg') {
        return 'kg';
      }

      if (key === 'workoutSession.lb') {
        return 'lb';
      }

      return key;
    },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    skin: { plateOffset: { md: 0 }, relief: null },
    colors: {
      background: { primary: '#000', card: '#000', tint: '#000' },
      status: { warning: '#f00', info: '#00f', error: '#f00' },
      text: { primary: '#fff' },
    },
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    locale: 'en-US',
    formatInteger: (value: number) => String(value),
  }),
}));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => mockWeightUnits }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockDistanceUnits }),
}));
jest.mock('@/components/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SkinTag', () => ({
  SkinTag: ({ label }: { label?: ReactNode }) => <span>{label}</span>,
}));
jest.mock('@/components/workout/session/GuidanceSummary', () => ({
  GuidanceBadgeLine: () => null,
}));

function recommendation(
  trackingType: TemplateRecommendation['exercise']['trackingType'],
  sets: TemplateRecommendation['sets']
) {
  return {
    templateExerciseId: 'te-1',
    exercise: { id: 'ex-1', name: 'Exercise', trackingType } as TemplateRecommendation['exercise'],
    sets,
    changes: [],
    state: null,
    previous: {
      allPrescribedSetsPerformed: true,
      rule: null,
      state: null,
      sets: [
        {
          weightKg: 0,
          reps: 60,
          durationS: 75,
          repsInReserve: 0,
          prescribedIndex: 0,
        },
      ],
    },
    rule: null,
    status: 'holding',
  } as TemplateRecommendation;
}

function renderList(row: TemplateRecommendation) {
  return render(<WorkoutRecommendationList recommendations={[row]} />);
}

describe('WorkoutRecommendationList typed targets', () => {
  beforeEach(() => {
    mockWeightUnits = 'metric';
    mockDistanceUnits = 'metric';
  });

  it('writes a duration target and last time as time, never weight x reps', () => {
    renderList(
      recommendation('duration', [
        { id: 's1', weight: 0, reps: 60, durationS: 90, setType: 'normal' },
      ])
    );

    expect(screen.getByTestId('recommendation-targets').textContent).toBe('1:30');
    expect(screen.getByText('Last time: 1:15')).toBeTruthy();
    expect(screen.queryByText(/0 kg × 60/)).toBeNull();
  });

  it('leaves out a target whose plan has only old reps, and keeps the last performed time', () => {
    renderList(recommendation('duration', [{ id: 's1', weight: 0, reps: 60, setType: 'normal' }]));

    expect(screen.queryByTestId('recommendation-targets')).toBeNull();
    expect(screen.queryByText(/0 kg × 60/)).toBeNull();
    expect(screen.getByText('Last time: 1:15')).toBeTruthy();
  });

  it('keeps an old performed set without its type values as weight x reps', () => {
    const row = recommendation('duration', [
      { id: 's1', weight: 0, reps: 60, durationS: 90, setType: 'normal' },
    ]);
    row.previous = {
      allPrescribedSetsPerformed: true,
      rule: null,
      state: null,
      sets: [{ weightKg: 0, reps: 60, repsInReserve: 0, prescribedIndex: 0 }],
    };

    renderList(row);

    expect(screen.getByTestId('recommendation-targets').textContent).toBe('1:30');
    expect(screen.getByText('Last time: 0 kg × 60')).toBeTruthy();
  });

  it('shows distance and time in miles for an imperial account', () => {
    mockWeightUnits = 'imperial';
    mockDistanceUnits = 'imperial';
    const row = recommendation('distance_duration', [
      { id: 's1', weight: 0, reps: 0, distanceM: 1609.344, durationS: 1500, setType: 'normal' },
    ]);
    row.previous = {
      allPrescribedSetsPerformed: true,
      rule: null,
      state: null,
      sets: [
        {
          weightKg: 0,
          reps: 0,
          distanceM: 3218.688,
          durationS: 3000,
          repsInReserve: 0,
          prescribedIndex: 0,
        },
      ],
    };

    renderList(row);

    expect(screen.getByTestId('recommendation-targets').textContent).toBe('1 mi · 25:00');
    expect(screen.getByText('Last time: 2 mi · 50:00')).toBeTruthy();
  });

  it('keeps the exact weight x reps text for a null type', () => {
    const row = recommendation(null, [{ id: 's1', weight: 60, reps: 10, setType: 'normal' }]);
    row.previous = {
      allPrescribedSetsPerformed: true,
      rule: null,
      state: null,
      sets: [{ weightKg: 60, reps: 10, repsInReserve: 0, prescribedIndex: 0 }],
    };

    renderList(row);

    expect(screen.getByTestId('recommendation-targets').textContent).toBe('60 kg × 10');
    expect(screen.getByText('Last time: 60 kg × 10')).toBeTruthy();
  });
});
