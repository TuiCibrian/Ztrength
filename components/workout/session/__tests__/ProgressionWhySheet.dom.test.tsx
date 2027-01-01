import { render, screen } from '@testing-library/react';
import React from 'react';

import { ProgressionWhySheet } from '@/components/workout/session/ProgressionWhySheet';
import type { SetPrescription } from '@/utils/setPrescription';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
    t: (key: string) => {
      if (key === 'workoutSession.kg') {
        return 'kg';
      }

      if (key === 'workoutSession.lb') {
        return 'lb';
      }

      if (key === 'workoutSession.repsShort') {
        return 'reps';
      }

      return key;
    },
  }),
}));
jest.mock('lucide-react-native', () => {
  const icon = () => () => null;

  return new Proxy({ __esModule: true }, { get: (_, name) => icon(String(name)) });
});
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
jest.mock('@/components/workout/session/GuidanceSummary', () => ({
  GuidanceBadgeLine: () => null,
}));
jest.mock('@/components/workout/session/sessionModel', () => ({
  PROGRESSION_METHOD_KEYS: {
    automatic: 'progression.methods.automatic',
    double_progression: 'progression.methods.double_progression',
    linear: 'progression.methods.linear',
    top_set_backoff: 'progression.methods.top_set_backoff',
    percentage: 'progression.methods.percentage',
  },
}));
jest.mock('@/components/workout/useAdjustmentMessage', () => ({
  useAdjustmentMessage: () => null,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useFormatAppNumber', () => {
  const format = jest.requireActual('@/utils/formatAppNumber');

  return {
    useFormatAppNumber: () => ({
      locale: 'en-US',
      formatInteger: (value: number, options?: Intl.NumberFormatOptions) =>
        format.formatAppInteger('en-US', value, options),
      formatDecimal: (value: number, max: number, options?: Intl.NumberFormatOptions) =>
        format.formatAppDecimal('en-US', value, max, options),
    }),
  };
});

const baseProps: React.ComponentProps<typeof ProgressionWhySheet> = {
  exerciseName: 'Exercise',
  state: 'rule',
  rule: null,
  prescription: null,
  units: 'metric',
  isBarLoaded: false,
  canEditPlan: false,
  onClose: jest.fn(),
  canRevert: false,
  onRevert: jest.fn(),
  onPlates: jest.fn(),
  onEditGym: jest.fn(),
  onEditPlan: jest.fn(),
  onEditTarget: jest.fn(),
};

function renderSheet(overrides: Partial<React.ComponentProps<typeof ProgressionWhySheet>>) {
  render(<ProgressionWhySheet {...baseProps} {...overrides} />);
}

function prescription(
  plan: SetPrescription['plan'],
  previous: SetPrescription['previous']
): SetPrescription {
  return {
    plan,
    previous,
    recommendation: plan,
  };
}

describe('ProgressionWhySheet set summaries', () => {
  it('shows weight × reps for a weight exercise', () => {
    renderSheet({
      trackingType: 'weight_reps',
      prescription: {
        plan: { weightKg: 100, reps: 8 },
        previous: { weightKg: 95, reps: 8 },
        recommendation: { weightKg: 102.5, reps: 8 },
      },
    });

    expect(screen.getByText('100 kg × 8')).toBeTruthy();
    expect(screen.getByText('95 kg × 8')).toBeTruthy();
    expect(screen.getByText('102.5 kg × 8')).toBeTruthy();
  });

  it('shows added and assisted weight with their signs', () => {
    const { rerender } = render(
      <ProgressionWhySheet
        {...baseProps}
        trackingType="bodyweight_weighted"
        prescription={prescription({ weightKg: 10, reps: 8 }, { weightKg: 5, reps: 8 })}
      />
    );

    expect(screen.getAllByText('+10 kg × 8')).toHaveLength(2);
    expect(screen.getByText('+5 kg × 8')).toBeTruthy();

    rerender(
      <ProgressionWhySheet
        {...baseProps}
        trackingType="bodyweight_assisted"
        prescription={prescription({ weightKg: 25, reps: 8 }, { weightKg: 30, reps: 8 })}
      />
    );

    expect(screen.getAllByText('-25 kg × 8')).toHaveLength(2);
    expect(screen.getByText('-30 kg × 8')).toBeTruthy();
  });

  it('shows time for a duration exercise using the planned set value', () => {
    renderSheet({
      trackingType: 'duration',
      setDurationS: 90,
      prescription: prescription({ weightKg: 0, reps: 0 }, { weightKg: 0, reps: 0, durationS: 75 }),
    });

    expect(screen.getAllByText('1:30')).toHaveLength(2);
    expect(screen.getByText('1:15')).toBeTruthy();
  });

  it('shows distance and time for a distance and duration exercise', () => {
    renderSheet({
      trackingType: 'distance_duration',
      setDurationS: 1500,
      setDistanceM: 5000,
      prescription: prescription(
        { weightKg: 0, reps: 0 },
        { weightKg: 0, reps: 0, durationS: 900, distanceM: 3000 }
      ),
    });

    expect(screen.getAllByText('5 km · 25:00')).toHaveLength(2);
    expect(screen.getByText('3 km · 15:00')).toBeTruthy();
  });

  it('shows time and weight for a duration and weight exercise', () => {
    renderSheet({
      trackingType: 'duration_weight',
      setDurationS: 60,
      prescription: prescription(
        { weightKg: 10, reps: 0 },
        { weightKg: 5, reps: 0, durationS: 45 }
      ),
    });

    expect(screen.getAllByText('1:00 · 10 kg')).toHaveLength(2);
    expect(screen.getByText('0:45 · 5 kg')).toBeTruthy();
  });
});
