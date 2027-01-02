/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';

const mockDetail = {
  workout: {
    name: 'Pádel',
    date: new Date('2026-12-01T10:00:00Z'),
    startedAt: new Date('2026-12-01T10:00:00Z').getTime(),
    completedAt: new Date('2026-12-01T11:30:00Z').getTime(),
    totalTime: 90,
    volume: 4321,
    calories: 620,
    notes: '',
    type: 'cardio',
    activity: 'padel',
    effort: 'hard',
    cardio: { activity: 'padel', distanceM: 4000, durationS: 5400 },
    volumeTrend: { data: [1] },
    exercises: [
      {
        id: 'hidden-exercise',
        name: 'Hidden exercise',
        sets: [],
        performedSetCount: 0,
        icon: () => null,
        iconColor: '#000',
        iconBgColor: '#eee',
        isSkipped: true,
      },
    ],
  },
  isLoading: false,
  isMenuVisible: true,
  setIsMenuVisible: jest.fn(),
  rawSets: [],
  logExercises: [{ exerciseId: 'fx-Walking_Treadmill' }],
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
  LogCardioModal: ({ visible, editLog }: { visible: boolean; editLog?: { activity: string } }) =>
    visible ? <div data-testid="edit-activity">{editLog?.activity}</div> : null,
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
  CardioSummaryCard: (props: Record<string, unknown>) => (
    <div data-testid="cardio-summary" data-props={JSON.stringify(props)}>
      {String(props.activity)}
    </div>
  ),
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

describe('PastWorkoutDetailModal for another sport', () => {
  it('shows name, icon, time and distance, hides volume, muscles and exercises, and edits the activity', () => {
    render(<PastWorkoutDetailModal visible onClose={jest.fn()} workoutId="workout-1" />);

    const summary = screen.getByTestId('cardio-summary');
    const props = JSON.parse(summary.getAttribute('data-props') ?? '{}');
    expect(props).toMatchObject({
      activity: 'padel',
      name: 'Pádel',
      time: '1:30',
      energy: '620 kcal',
    });
    expect(props.distance).toContain('4');
    expect(screen.queryByText('workoutDetail.volume')).toBeNull();
    expect(screen.queryByTestId('volume-trend')).toBeNull();
    expect(screen.queryByTestId('muscles')).toBeNull();
    expect(screen.queryByText('Hidden exercise')).toBeNull();

    fireEvent.click(screen.getByText('menu-edit'));
    expect(screen.getByTestId('edit-activity').textContent).toBe('padel');
  });
});
