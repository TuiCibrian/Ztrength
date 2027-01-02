/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';

const mockDetail = {
  workout: {
    name: 'Push day',
    date: new Date('2026-12-01T10:00:00Z'),
    totalTime: 0,
    volume: 4675,
    calories: 0,
    notes: '',
    cardio: null,
    volumeTrend: { data: [] },
    exercises: [],
  },
  isLoading: false,
  isMenuVisible: false,
  setIsMenuVisible: jest.fn(),
  rawSets: [],
  logExercises: [],
  exercises: [],
  templateId: null as string | null,
  externalId: null,
  setExternalId: jest.fn(),
  reload: jest.fn(),
};

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'es-ES' } }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-depth'],
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useExerciseUserSettings', () => ({
  useExerciseUserSettings: () => ({ unitsFor: () => 'metric' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergy: (value: number) => String(value), unitLabel: 'kcal' }),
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
jest.mock('@/hooks/useExerciseVolumeTrend', () => ({
  useExerciseVolumeTrend: () => null,
}));
jest.mock('@/hooks/usePastWorkoutDetail', () => ({
  usePastWorkoutDetail: () => mockDetail,
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    deleteWorkoutLog: jest.fn(),
    getWorkoutWithDetails: jest.fn(),
  },
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/PastWorkoutBottomMenu', () => ({
  PastWorkoutBottomMenu: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: () => null,
}));
jest.mock('@/components/modals/EditPastWorkoutDataModal', () => () => null);
jest.mock('@/components/modals/CreateWorkoutModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/EditWorkoutMetadataModal', () => () => null);
jest.mock('@/components/modals/LogCardioModal', () => ({ LogCardioModal: () => null }));
jest.mock('@/components/modals/WorkoutSessionHistoryModal', () => ({
  WorkoutSessionHistoryModal: () => null,
}));
jest.mock('@/components/modals/WorkoutMusclesModal', () => ({
  WorkoutMusclesModal: () => null,
}));
jest.mock('@/components/workout/CardioSummaryCard', () => ({ CardioSummaryCard: () => null }));
jest.mock('@/components/workout/PlatedWorkoutSummary', () => ({
  PlatedWorkoutSummary: () => null,
}));
jest.mock('@/components/workout/VolumeTrendCard', () => ({ VolumeTrendCard: () => null }));
jest.mock('@/components/WorkoutMusclesDetails', () => ({ WorkoutMusclesDetails: () => null }));
jest.mock('@/database/services/MuscleService', () => ({ MuscleService: {} }));
jest.mock('@/services/healthConnect', () => ({ healthConnectService: {} }));
jest.mock('@/services/healthConnectWorkout', () => ({ writeWorkoutToHealthConnect: jest.fn() }));

describe('PastWorkoutDetailModal volume', () => {
  it('groups thousands in the past workout volume in Spanish', () => {
    render(<PastWorkoutDetailModal visible onClose={jest.fn()} workoutId="workout-1" />);

    expect(screen.getByText('4.675')).toBeTruthy();
    expect(screen.queryByText('4675')).toBeNull();
  });
});
