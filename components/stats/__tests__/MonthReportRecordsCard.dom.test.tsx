/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { MonthReportRecordsCard } from '@/components/stats/MonthReportRecordsCard';
import type { ExerciseRecord } from '@/utils/trainingStats/records';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const messages: Record<string, string> = {
        'monthReport.records': 'Records of the month',
        'monthReport.noRecords': 'No new records this month',
        'monthReport.recordBefore': '{{type}} · Before, {{value}}',
        'workoutSession.repsShort': 'reps',
        'workoutSession.kg': 'kg',
        'workoutSession.lb': 'lb',
        'weeklyReview.prTypes.weight': 'Heaviest weight',
        'weeklyReview.prTypes.volume': 'Volume',
        'weeklyReview.prTypes.distance': 'Distance',
        'weeklyReview.prTypes.one_rep_max': 'Estimated 1RM',
      };
      let text = messages[key] ?? key;
      for (const [name, value] of Object.entries(options ?? {})) {
        text = text.replaceAll(`{{${name}}}`, String(value));
      }

      return text;
    },
  }),
}));
jest.mock('lucide-react-native', () => ({
  Trophy: () => <span data-testid="trophy" />,
}));
jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/skin/SkinBox', () => ({
  useSkinInk: () => '#f00',
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    iconSize: { lg: 20 },
    colors: { accent: { primary: '#f00' } },
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US' }),
}));

const date = 100;

function record(overrides: Partial<ExerciseRecord> & Pick<ExerciseRecord, 'type'>): ExerciseRecord {
  return {
    exerciseId: 'bench',
    exerciseName: 'Bench press',
    trackingType: 'weight_reps',
    previousBest: { weight: 80, reps: 10, volume: 800, date: 1 },
    newRecord: { weight: 90, reps: 10, volume: 900 },
    workoutId: 'w1',
    date,
    day: 0,
    kinds: [overrides.type],
    newSet: {},
    previousSet: {},
    ...overrides,
  };
}

const records: ExerciseRecord[] = [
  record({ type: 'weight' }),
  record({ type: 'volume' }),
  record({ type: 'one_rep_max' }),
  record({
    exerciseId: 'run',
    exerciseName: 'Run',
    trackingType: 'distance_duration',
    type: 'distance',
    previousBest: {
      weight: 0,
      reps: 0,
      volume: 0,
      date: 1,
      durationS: 1200,
      distanceM: 3000,
    },
    newRecord: { weight: 0, reps: 0, volume: 0, durationS: 1800, distanceM: 5000 },
  }),
];

describe('MonthReportRecordsCard', () => {
  it('uses account units for volume and distance with an imperial exercise override', () => {
    render(
      <MonthReportRecordsCard records={records} accountUnits="metric" unitsFor={() => 'imperial'} />
    );

    const weightRow = screen.getByTestId(`month-record-bench-weight-${date}`).textContent ?? '';
    expect(weightRow).toContain('198.4 lb');
    expect(weightRow).toContain('Before, 176.4 lb');

    const volumeRow = screen.getByTestId(`month-record-bench-volume-${date}`).textContent ?? '';
    expect(volumeRow).toContain('900 kg');
    expect(volumeRow).toContain('Before, 800 kg');

    const distanceRow = screen.getByTestId(`month-record-run-distance-${date}`).textContent ?? '';
    expect(distanceRow).toContain('5 km');
    expect(distanceRow).toContain('Before, 3 km');

    const oneRepMaxRow =
      screen.getByTestId(`month-record-bench-one_rep_max-${date}`).textContent ?? '';
    expect(oneRepMaxRow).toContain('198.4 lb × 10');
    expect(oneRepMaxRow).toContain('Before, 176.4 lb × 10');
  });

  it('uses account units for volume and distance with a metric exercise override', () => {
    render(
      <MonthReportRecordsCard records={records} accountUnits="imperial" unitsFor={() => 'metric'} />
    );

    const weightRow = screen.getByTestId(`month-record-bench-weight-${date}`).textContent ?? '';
    expect(weightRow).toContain('90 kg');
    expect(weightRow).toContain('Before, 80 kg');

    const volumeRow = screen.getByTestId(`month-record-bench-volume-${date}`).textContent ?? '';
    expect(volumeRow).toContain('1,984.2 lb');
    expect(volumeRow).toContain('Before, 1,763.7 lb');

    const distanceRow = screen.getByTestId(`month-record-run-distance-${date}`).textContent ?? '';
    expect(distanceRow).toContain('3.11 mi');
    expect(distanceRow).toContain('Before, 1.86 mi');

    const oneRepMaxRow =
      screen.getByTestId(`month-record-bench-one_rep_max-${date}`).textContent ?? '';
    expect(oneRepMaxRow).toContain('90 kg × 10');
    expect(oneRepMaxRow).toContain('Before, 80 kg × 10');
  });

  it('shows no earlier mark when the exercise had none before the month', () => {
    render(
      <MonthReportRecordsCard
        records={[
          record({ type: 'weight', previousBest: { weight: 0, reps: 0, volume: 0, date: 0 } }),
        ]}
        accountUnits="metric"
        unitsFor={() => 'metric'}
      />
    );

    const row = screen.getByTestId(`month-record-bench-weight-${date}`).textContent ?? '';
    expect(row).toContain('Heaviest weight');
    expect(row).not.toContain('Before');
  });
});
