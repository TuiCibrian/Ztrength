/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';

jest.setTimeout(30000);

const mockDetail = {
  workout: {
    name: 'Run',
    date: new Date('2026-12-01T10:00:00Z'),
    startedAt: new Date('2026-12-01T10:00:00Z').getTime(),
    completedAt: new Date('2026-12-01T10:30:00Z').getTime(),
    totalTime: 30,
    volume: 0,
    calories: 387,
    notes: '',
    type: 'cardio',
    activity: 'run',
    effort: null,
    cardio: { activity: 'run', distanceM: 5000, durationS: 1800 },
    caloriesSource: 'app_estimate' as 'app_estimate' | 'override' | null,
    caloriesEstimateWeightKg: 70 as number | null,
    volumeTrend: { data: [] },
    exercises: [],
  },
  isLoading: false,
  isMenuVisible: true,
  setIsMenuVisible: jest.fn(),
  rawSets: [],
  logExercises: [{ exerciseId: 'fx-Trail_Running_Walking' }],
  exercises: [],
  templateId: null as string | null,
  externalId: null,
  setExternalId: jest.fn(),
  reload: jest.fn(),
};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (value: number) => String(value),
    formatEnergyWithUnit: (value: number) => `${value} kcal`,
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'es-ES' }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => undefined }));
jest.mock('@/hooks/useEditWorkoutSets', () => ({
  useEditWorkoutSets: () => ({ isSaving: false, error: null, saveSets: jest.fn() }),
}));
jest.mock('@/hooks/useNativeShareText', () => ({
  useNativeShareText: () => ({ shareText: jest.fn() }),
}));
jest.mock('@/hooks/useChartCapture', () => ({
  useChartCapture: () => ({
    captureRef: { current: null },
    isCapturing: false,
    captureAndShare: jest.fn(),
  }),
}));
jest.mock('@/hooks/useExerciseVolumeTrend', () => ({ useExerciseVolumeTrend: () => null }));
jest.mock('@/hooks/usePastWorkoutDetail', () => ({ usePastWorkoutDetail: () => mockDetail }));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { deleteWorkoutLog: jest.fn(), getWorkoutWithDetails: jest.fn() },
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/PastWorkoutBottomMenu', () => ({
  PastWorkoutBottomMenu: ({ visible, onEdit }: { visible: boolean; onEdit?: () => void }) =>
    visible ? <button onClick={onEdit}>menu-edit</button> : null,
}));
jest.mock('@/components/modals/LogCardioModal', () => ({
  LogCardioModal: ({ visible, editLog }: { visible: boolean; editLog?: unknown }) =>
    visible ? (
      <div data-testid="edit-activity" data-props={JSON.stringify(editLog)}>
        {(editLog as { activity?: string })?.activity}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/EditPastWorkoutDataModal', () => () => null);
jest.mock('@/components/modals/CreateWorkoutModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/EditWorkoutMetadataModal', () => () => null);
jest.mock('@/components/modals/WorkoutSessionHistoryModal', () => ({
  WorkoutSessionHistoryModal: () => null,
}));
jest.mock('@/components/modals/WorkoutMusclesModal', () => ({ WorkoutMusclesModal: () => null }));
jest.mock('@/components/workout/CardioSummaryCard', () => ({
  CardioSummaryCard: () => <div data-testid="cardio-summary" />,
}));
jest.mock('@/components/workout/PlatedWorkoutSummary', () => ({
  PlatedWorkoutSummary: () => null,
}));
jest.mock('@/components/workout/VolumeTrendCard', () => ({
  VolumeTrendCard: () => <div data-testid="volume-trend" />,
}));
jest.mock('@/components/WorkoutMusclesDetails', () => ({
  WorkoutMusclesDetails: () => <div data-testid="muscles" />,
}));
jest.mock('@/database/services/MuscleService', () => ({ MuscleService: {} }));
jest.mock('@/services/healthConnect', () => ({ healthConnectService: {} }));
jest.mock('@/services/healthConnectWorkout', () => ({ writeWorkoutToHealthConnect: jest.fn() }));

function editLogProps() {
  return JSON.parse(screen.getByTestId('edit-activity').getAttribute('data-props') ?? '{}');
}

describe('PastWorkoutDetailModal cardio edit provenance handoff', () => {
  beforeEach(() => {
    mockDetail.workout.calories = 387;
    mockDetail.workout.caloriesSource = 'app_estimate';
    mockDetail.workout.caloriesEstimateWeightKg = 70;
  });

  it('passes the stored app-estimate source and estimate facts to LogCardioModal', () => {
    render(<PastWorkoutDetailModal visible onClose={jest.fn()} workoutId="workout-1" />);

    fireEvent.click(screen.getByText('menu-edit'));

    expect(editLogProps()).toMatchObject({
      activity: 'run',
      caloriesBurned: 387,
      caloriesSource: 'app_estimate',
      caloriesEstimateWeightKg: 70,
    });
  });

  it('passes a supplied legacy value without inventing estimate weight', () => {
    mockDetail.workout.calories = 440;
    mockDetail.workout.caloriesSource = null;
    mockDetail.workout.caloriesEstimateWeightKg = null;
    render(<PastWorkoutDetailModal visible onClose={jest.fn()} workoutId="workout-1" />);

    fireEvent.click(screen.getByText('menu-edit'));

    expect(editLogProps()).toMatchObject({
      caloriesBurned: 440,
      caloriesSource: null,
      caloriesEstimateWeightKg: null,
    });
  });
});
