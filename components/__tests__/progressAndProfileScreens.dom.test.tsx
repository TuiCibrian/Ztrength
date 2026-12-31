/**
 * @jest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';
import React from 'react';

import ProgressScreen from '@/app/app/(tabs)/progress';
import { useAppLock } from '@/context/AppLockContext';
import { useProgressData } from '@/hooks/useProgressData';

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useRouter: () => ({ navigate: jest.fn() }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en-US' } }),
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => () => <span data-icon={name} />;
  return new Proxy({ __esModule: true }, { get: (_, n) => icon(String(n)) });
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useAppSafeAreaInsets', () => ({
  useAppSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatDecimal: (v: number) => String(v),
    formatInteger: (v: number) => String(v),
    formatRoundedDecimal: (v: number) => String(v),
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: 'metric',
    weightUnit: 'kg',
    heightUnit: 'cm',
    chartTooltipPosition: 'top',
    showWeightPrediction: true,
  }),
}));
jest.mock('@/hooks/useAiEnabled', () => ({ useAiEnabled: () => ({ isEnabled: false }) }));
jest.mock('@/hooks/useSyncTracking', () => ({
  useSyncTracking: () => ({ isSyncing: false, syncNow: jest.fn(), syncInBackground: jest.fn() }),
}));
jest.mock('@/hooks/useMuscleLoad', () => ({
  useMuscleLoad: () => ({ load: new Map(), sets: [], isLoading: false }),
}));
jest.mock('@/context/AppLockContext', () => ({
  useAppLock: jest.fn(() => ({ isLocked: () => false })),
}));
jest.mock('@/context/ChartTooltipContext', () => ({
  ChartTooltipProvider: ({ children }: any) => <>{children}</>,
  useChartTooltip: () => ({ dismissAll: jest.fn() }),
}));
jest.mock('@/hooks/useProgressData', () => ({ useProgressData: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));
jest.mock('@/utils/progressEmptyPeriod', () => ({ emptyProgressSections: () => [] }));
jest.mock('@/utils/skin', () => ({
  ...jest.requireActual('@/utils/skin'),
  listCardTone: () => 'neutral',
}));

jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/ScreenHeader', () => ({
  ScreenHeader: ({ title }: any) => <div>{title}</div>,
}));
jest.mock('@/components/theme/HeaderMenuButton', () => ({ HeaderMenuButton: () => null }));
jest.mock('@/components/theme/IconButton', () => ({ IconButton: () => null }));
jest.mock('@/components/theme/AnimatedContent', () => ({
  AnimatedContent: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/theme/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
jest.mock('@/components/theme/ProgressIndicator', () => ({ ProgressIndicator: () => null }));
jest.mock('@/components/theme/ListGroup', () => ({
  ListGroup: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/modals/DataSettingsModal', () => ({ DataSettingsModal: () => null }));
jest.mock('@/components/lock/AreaLockGate', () => ({
  AreaLockGate: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/progress/ProgressDateFilter', () => ({ ProgressDateFilter: () => null }));
jest.mock('@/components/progress/ProgressEmptyPeriodNotice', () => ({
  ProgressEmptyPeriodNotice: () => null,
}));
jest.mock('@/components/progress/ProgressInsightsSection', () => ({
  ProgressInsightsSection: () => null,
}));
jest.mock('@/components/cards/CaloriesBurnedCard', () => ({
  CaloriesBurnedCard: () => <div data-testid="calories-burned-card" />,
}));
jest.mock('@/components/progress/BodyMetricsCharts', () => ({
  BodyMetricsCharts: () => <div data-testid="body-metrics-charts" />,
}));
jest.mock('@/components/progress/NutritionCharts', () => ({
  NutritionCharts: () => <div data-testid="nutrition-charts" />,
}));
jest.mock('@/components/progress/WorkoutCharts', () => ({
  WorkoutCharts: () => <div data-testid="workout-charts" />,
}));
jest.mock('@/components/progress/MuscleLoadCard', () => ({
  MuscleLoadCard: () => <div data-testid="muscle-load-card" />,
}));
jest.mock('@/components/progress/WeeklyMuscleSetsCard', () => ({
  WeeklyMuscleSetsCard: () => <div data-testid="weekly-muscle-sets-card" />,
}));
jest.mock('@/components/progress/StrengthLevelsCard', () => ({
  StrengthLevelsCard: () => <div data-testid="strength-levels-card" />,
}));
jest.mock('@/components/progress/VolumeCaloriesChart', () => ({
  VolumeCaloriesChart: () => <div data-testid="volume-calories-chart" />,
}));
jest.mock('@/components/progress/BodyCompProteinChart', () => ({
  BodyCompProteinChart: () => <div data-testid="body-comp-protein-chart" />,
}));
jest.mock('@/components/progress/MenstrualPerformanceChart', () => ({
  MenstrualPerformanceChart: () => <div data-testid="menstrual-chart" />,
}));
jest.mock('@/components/progress/RecoveryTrainingChart', () => ({
  RecoveryTrainingChart: () => <div data-testid="recovery-training-chart" />,
}));
jest.mock('@/components/progress/MacroMuscleChart', () => ({
  MacroMuscleChart: () => <div data-testid="macro-muscle-chart" />,
}));
jest.mock('@/components/progress/MoodHistoryChart', () => ({
  MoodHistoryChart: () => <div data-testid="mood-history-chart" />,
}));
jest.mock('@/components/progress/MoodCaloriesChart', () => ({
  MoodCaloriesChart: () => <div data-testid="mood-calories-chart" />,
}));
jest.mock('@/components/progress/MoodVolumeChart', () => ({
  MoodVolumeChart: () => <div data-testid="mood-volume-chart" />,
}));
jest.mock('@/components/progress/MoodMacrosChart', () => ({
  MoodMacrosChart: () => <div data-testid="mood-macros-chart" />,
}));
jest.mock('@/components/progress/AdherenceHistoryChart', () => ({
  AdherenceHistoryChart: () => null,
}));
jest.mock('@/components/progress/ProgressChartSection', () => ({
  ProgressChartSection: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/charts/LineChart', () => ({ LineChart: () => null }));

jest.mock('@/components/cards/GenericCard', () => ({
  GenericCard: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('@/components/skin/Sticker', () => ({ Sticker: () => null }));
const sampleProgressData = {
  weightHistory: [],
  weightTrendHistory: [],
  fatHistory: [],
  ffmiHistory: [],
  nutritionHistory: [],
  workoutVolumeHistory: [],
  muscleGroupSets: [],
  measurementsHistory: {},
  insights: null,
  correlationHistory: [{ date: 1 }],
  bodyCompProteinHistory: [{ date: 1 }],
  cycleBandHistory: [{ date: 1 }],
  recoveryTrainingHistory: [{ date: 1 }],
  macroMuscleHistory: [{ date: 1 }],
  moodHistory: [{ date: 1 }],
  moodCaloriesHistory: [{ date: 1 }],
  moodVolumeHistory: [{ date: 1 }],
  moodMacrosHistory: [{ date: 1 }],
  waterIntakeHistory: [],
  supplementIntakeSeries: [],
};

describe('ProgressScreen bug fixes', () => {
  const originalRic = globalThis.requestIdleCallback;
  const originalCic = globalThis.cancelIdleCallback;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    delete (globalThis as any).requestIdleCallback;
    delete (globalThis as any).cancelIdleCallback;
    jest.mocked(useAppLock).mockReturnValue({ isLocked: () => false } as never);
    jest.mocked(useProgressData).mockReturnValue({
      data: sampleProgressData,
      allAggregationData: {
        daily: sampleProgressData,
        weekly: sampleProgressData,
        monthly: sampleProgressData,
      },
      isLoading: false,
      preset: '30d',
      changePreset: jest.fn(),
      appliedCustomRange: null,
      applyCustomRange: jest.fn(),
      useWeeklyAverages: false,
      setUseWeeklyAverages: jest.fn(),
      refresh: jest.fn(),
      hasAnyAggregationData: (fn: (d: any) => any[]) => (fn(sampleProgressData) ?? []).length > 0,
    } as never);
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalRic) {
      globalThis.requestIdleCallback = originalRic;
    }
    if (originalCic) {
      globalThis.cancelIdleCallback = originalCic;
    }
  });

  it('advances chartPhase in ProgressScreen without requestIdleCallback even when mounting with isLoading=false', () => {
    render(<ProgressScreen />);

    act(() => {
      jest.advanceTimersByTime(10);
    });
    expect(screen.getByTestId('nutrition-charts')).toBeTruthy();
    expect(screen.getByTestId('workout-charts')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('volume-calories-chart')).toBeTruthy();
    expect(screen.getByTestId('mood-history-chart')).toBeTruthy();
  });

  it('hides nutrition, workout, and combined sub-charts in ProgressScreen when locked', () => {
    jest.mocked(useAppLock).mockReturnValue({
      isLocked: (area: string) => area === 'nutrition' || area === 'workout',
    } as never);

    render(<ProgressScreen />);
    act(() => {
      jest.advanceTimersByTime(600);
    });

    expect(screen.getByTestId('body-metrics-charts')).toBeTruthy();
    expect(screen.getByTestId('mood-history-chart')).toBeTruthy();

    expect(screen.queryByTestId('nutrition-charts')).toBeNull();
    expect(screen.queryByTestId('workout-charts')).toBeNull();
    expect(screen.queryByTestId('muscle-load-card')).toBeNull();
    expect(screen.queryByTestId('weekly-muscle-sets-card')).toBeNull();
    expect(screen.queryByTestId('volume-calories-chart')).toBeNull();
    expect(screen.queryByTestId('body-comp-protein-chart')).toBeNull();
    expect(screen.queryByTestId('recovery-training-chart')).toBeNull();
    expect(screen.queryByTestId('macro-muscle-chart')).toBeNull();
    expect(screen.queryByTestId('mood-calories-chart')).toBeNull();
    expect(screen.queryByTestId('mood-volume-chart')).toBeNull();
    expect(screen.queryByTestId('mood-macros-chart')).toBeNull();
  });
});
