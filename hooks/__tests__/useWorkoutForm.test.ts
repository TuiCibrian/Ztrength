/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Alert } from 'react-native';

import { findLiveIds } from '@/database/findLiveIds';
import Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useWorkoutForm } from '@/hooks/useWorkoutForm';
import { handleError } from '@/utils/handleError';
import * as workoutUtils from '@/utils/workout';
import { ExerciseMetadata } from '@/utils/workout';

// Mock dependencies
// Only `Alert` is stubbed: the rest of the module has to stay real because NativeWind's
// JSX runtime (pulled in through ConfettiInteractionsContext) reads `Appearance` at import.
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Alert: {
    alert: jest.fn(),
  },
}));

const mockRouterBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockRouterBack,
  }),
}));

const mockTranslate = (key: string, defaultValue?: string) => defaultValue || key;
jest.mock('react-i18next', () => ({
  // `lang/lang.ts` loads for real further down the graph and calls
  // `i18n.use(initReactI18next)`, which throws on an undefined module.
  initReactI18next: jest.requireActual('react-i18next').initReactI18next,
  useTranslation: () => ({
    t: mockTranslate,
  }),
}));

jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/database/findLiveIds', () => ({ findLiveIds: jest.fn() }));

jest.mock('../../database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {
    getTemplateWithDetails: jest.fn(),
    convertTemplateExercisesToUI: jest.fn(),
    saveTemplate: jest.fn(),
    getSuggestedWeightAndRepsForExercise: jest.fn(),
    getWorkoutRoutinePrefill: jest.fn(),
  },
}));

jest.mock('../../database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: {
    getMembershipsForTemplate: jest.fn(() => ({
      fetch: jest.fn().mockResolvedValue([]),
    })),
  },
}));

const mockShowSnackbar = jest.fn();
jest.mock('../../context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

jest.mock('../../utils/handleError', () => ({
  handleError: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ showConfetti: jest.fn(), triggerConfetti: jest.fn() }),
}));

jest.mock('../useSettings', () => ({
  useSettings: () => ({ units: 'metric', defaultRestSeconds: 90 }),
}));

const mockTheme = { colors: { background: {}, accent: {}, text: {} } };
jest.mock('../useTheme', () => ({
  useTheme: () => mockTheme,
}));

jest.mock('../../utils/workout', () => ({
  ...jest.requireActual('../../utils/workout'),
  transformScheduleDays: jest.fn(),
  validateWorkoutTitle: jest.fn(),
}));

const mockWorkoutTemplateService = WorkoutTemplateService as jest.Mocked<
  typeof WorkoutTemplateService
>;
const mockWorkoutPlanRepository = WorkoutPlanRepository as jest.Mocked<
  typeof WorkoutPlanRepository
>;
const mockWorkoutUtils = workoutUtils as jest.Mocked<typeof workoutUtils>;
const mockAlert = Alert as jest.Mocked<typeof Alert>;
const mockHandleError = handleError as jest.MockedFunction<typeof handleError>;

const mockOnSaveSuccess = jest.fn();

describe('hooks/useWorkoutForm', () => {
  const mockExercise: Partial<Exercise> = {
    id: 'ex-1',
    name: 'Bench Press',
    equipmentType: 'barbell',
  };

  const loadedExercise = {
    id: 'ex-1',
    label: 'Bench Press',
    sets: 2,
    reps: 8,
    weight: 60,
    isBodyweight: false,
    restTimeAfter: 120,
    setType: 'warmup',
    setRows: [
      { reps: 12, weightKg: 20, setType: 'warmup' },
      { reps: 8, weightKg: 60, setType: 'normal' },
    ],
  };

  const mockTemplate = {
    id: 'template-1',
    name: 'Test Workout',
    description: 'Test Description',
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouterBack.mockClear();
    mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({ valid: true });
    mockWorkoutTemplateService.getWorkoutRoutinePrefill.mockResolvedValue(null);
    (fetchByIds as jest.Mock).mockResolvedValue([mockExercise]);
    mockWorkoutTemplateService.getSuggestedWeightAndRepsForExercise.mockResolvedValue({
      weightKg: 40,
      reps: 12,
    });
    mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
      template: {} as any,
      templateExercises: [],
      sets: [],
      schedule: [],
    });
    mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
    mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);
    mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
      fetch: jest.fn().mockResolvedValue([]),
    } as any);
  });

  describe('initial state', () => {
    it('should initialize with default values in create mode', () => {
      const { result } = renderHook(() => useWorkoutForm());

      expect(result.current.workoutTitle).toBe('');
      expect(result.current.description).toBe('');
      expect(result.current.workoutInsights).toBe('none');
      expect(result.current.selectedDays).toEqual([]);
      expect(result.current.focusedField).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isSaving).toBe(false);
      expect(result.current.exercises).toEqual([]);
      expect(result.current.isEditMode).toBe(false);
    });

    it('should initialize with loading true in edit mode', () => {
      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      expect(result.current.isEditMode).toBe(true);
      expect(result.current.isLoading).toBe(true);
    });
  });

  describe('loadTemplate', () => {
    it('should load template data in edit mode', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: 'Workout description',
      };

      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }, { dayOfWeek: 'Wednesday' }];
      const mockExercisesInWorkout = [
        {
          id: 'ex-1',
          label: 'Bench Press',
          description: '3 sets × 10 reps',
          sets: 3,
          reps: 10,
          weight: 0,
          isBodyweight: false,
          groupId: undefined,
        },
      ];

      const mockTemplateExercises = [] as any;
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue(
        mockExercisesInWorkout as any
      );
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0, 2]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.workoutTitle).toBe('My Workout');
      expect(result.current.description).toBe('Workout description');
      expect(result.current.selectedDays).toEqual([0, 2]);
      expect(result.current.selectedPlanIds).toEqual([]);
      expect(mockWorkoutTemplateService.getTemplateWithDetails).toHaveBeenCalledWith('template-1');
      expect(mockWorkoutTemplateService.convertTemplateExercisesToUI).toHaveBeenCalledWith(
        mockTemplateExercises,
        mockSets
      );
    });

    it('should load active plan memberships separately from a standalone schedule', async () => {
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: { name: 'Push', weekDaysJson: [6] } as any,
        templateExercises: [],
        sets: [],
        schedule: [{ dayOfWeek: 'Tuesday' }] as any,
      });
      mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([{ planId: 'plan-1' }, { planId: 'plan-2' }]),
      } as any);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([1]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.selectedDays).toEqual([1]);
      expect(result.current.selectedPlanIds).toEqual(['plan-1', 'plan-2']);
    });

    it('should handle loading error', async () => {
      const error = new Error('Failed to load');
      mockWorkoutTemplateService.getTemplateWithDetails.mockRejectedValue(error);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.loadTemplate',
        expect.objectContaining({ snackbarMessage: 'createWorkout.loadError' })
      );
    });

    it('should not load template in create mode', () => {
      renderHook(() => useWorkoutForm());

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('should not load when templateId is empty string', () => {
      renderHook(() => useWorkoutForm({ templateId: '' }));

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('should not load when templateId is null', () => {
      renderHook(() => useWorkoutForm({ templateId: null as unknown as string | undefined }));

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('preserves typed targets and old targets on open and through an unrelated save', async () => {
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: { name: 'Timed', description: '', workoutInsightsType: 'none' } as any,
        templateExercises: [],
        sets: [],
        schedule: [],
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([
        {
          id: 'ex-duration',
          label: 'Plank',
          sets: 1,
          reps: 0,
          weight: 0,
          isBodyweight: true,
          trackingType: 'duration',
          setRows: [{ reps: 0, weightKg: 0, setType: 'normal', durationS: 90 }],
        },
        {
          id: 'ex-old',
          label: 'Legacy',
          sets: 1,
          reps: 8,
          weight: 15,
          isBodyweight: false,
          trackingType: null,
          setRows: [{ reps: 8, weightKg: 15, setType: 'normal', durationS: 120, distanceM: 30 }],
        },
      ] as any);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.exercises[0].setRows).toEqual([
        { reps: 0, weightKg: 0, setType: 'normal', durationS: 90 },
      ]);
      expect(result.current.exercises[1].setRows).toEqual([
        { reps: 8, weightKg: 15, setType: 'normal', durationS: 120, distanceM: 30 },
      ]);

      act(() => {
        result.current.setWorkoutTitle('Timed renamed');
      });
      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          templateId: 'template-1',
          name: 'Timed renamed',
          exercises: [
            expect.objectContaining({
              id: 'ex-duration',
              setRows: [{ reps: 0, weightKg: 0, setType: 'normal', durationS: 90 }],
            }),
            expect.objectContaining({
              id: 'ex-old',
              setRows: [
                { reps: 8, weightKg: 15, setType: 'normal', durationS: 120, distanceM: 30 },
              ],
            }),
          ],
        })
      );
    });

    it('should set description to empty string when template.description is null', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: null,
      };
      const mockTemplateExercises = [] as any;
      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }];

      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.description).toBe('');
    });

    it('should set description to empty string when template.description is undefined', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: undefined,
      };
      const mockTemplateExercises = [] as any;
      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }];

      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.description).toBe('');
    });
  });

  describe('loadPrefill', () => {
    it('fills the routine editor from a free workout and saves only when asked', async () => {
      mockWorkoutTemplateService.getWorkoutRoutinePrefill.mockResolvedValue({
        title: 'Free training',
        type: 'free',
        icon: 'dumbbell',
        exercises: [
          {
            id: 'ex-1',
            name: 'Bench Press',
            sets: 2,
            reps: 8,
            weight: 60,
            isBodyweight: false,
            restTimeAfter: 90,
            notes: 'Pause',
            progression: null,
            setRows: [
              { reps: 8, weightKg: 60, setType: 'normal' },
              { reps: 8, weightKg: 60, setType: 'drop_set' },
            ],
          },
        ],
      });

      const { result } = renderHook(() =>
        useWorkoutForm({ sourceWorkoutLogId: 'free-log', onSaveSuccess: mockOnSaveSuccess })
      );

      expect(result.current.isLoading).toBe(true);
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockWorkoutTemplateService.getWorkoutRoutinePrefill).toHaveBeenCalledWith('free-log');
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();
      expect(result.current.workoutTitle).toBe('Free training');
      expect(result.current.workoutType).toBe('strength');
      expect(result.current.icon).toBe('dumbbell');
      expect(result.current.exercises).toHaveLength(1);
      expect(result.current.exercises[0]).toMatchObject({
        id: 'ex-1',
        name: 'Bench Press',
        notes: 'Pause',
        restTimeAfter: 90,
        setRows: [
          { reps: 8, weightKg: 60, setType: 'normal' },
          { reps: 8, weightKg: 60, setType: 'drop_set' },
        ],
      });

      act(() => {
        result.current.setWorkoutTitle('Push day');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          templateId: undefined,
          name: 'Push day',
          exercises: [
            expect.objectContaining({
              id: 'ex-1',
              label: 'Bench Press',
              restTimeAfter: 90,
              notes: 'Pause',
              setRows: [
                { reps: 8, weightKg: 60, setType: 'normal' },
                { reps: 8, weightKg: 60, setType: 'drop_set' },
              ],
            }),
          ],
        })
      );
      expect(mockOnSaveSuccess).toHaveBeenCalledTimes(1);
    });

    it('keeps a normal workout type and edits the prefilled name', async () => {
      mockWorkoutTemplateService.getWorkoutRoutinePrefill.mockResolvedValue({
        title: 'Upper A',
        type: 'calisthenics',
        exercises: [],
      });

      const { result } = renderHook(() => useWorkoutForm({ sourceWorkoutLogId: 'free-log' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.workoutTitle).toBe('Upper A');
      expect(result.current.workoutType).toBe('calisthenics');
    });

    it('reports a prefill load failure without saving', async () => {
      const error = new Error('missing workout');
      mockWorkoutTemplateService.getWorkoutRoutinePrefill.mockRejectedValue(error);

      const { result } = renderHook(() => useWorkoutForm({ sourceWorkoutLogId: 'free-log' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.loadPrefill',
        expect.objectContaining({ snackbarMessage: 'createWorkout.loadError' })
      );
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();
    });
  });

  describe('toggleDay', () => {
    it('should add day when not selected', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(0);
      });

      expect(result.current.selectedDays).toEqual([0]);
    });

    it('should remove day when already selected', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(0);
        result.current.toggleDay(1);
        result.current.toggleDay(0);
      });

      expect(result.current.selectedDays).toEqual([1]);
    });

    it('should keep days sorted', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(3);
        result.current.toggleDay(1);
        result.current.toggleDay(5);
      });

      expect(result.current.selectedDays).toEqual([1, 3, 5]);
    });
  });

  describe('addExercises', () => {
    it('adds each exercise once, in tap order, with a single suggested set', async () => {
      (fetchByIds as jest.Mock).mockResolvedValue([
        mockExercise,
        { id: 'ex-2', name: 'Pull up', equipmentType: 'bodyweight' },
      ]);
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.addExercises(['ex-2', 'ex-1']);
      });
      await act(async () => {
        await result.current.addExercises(['ex-1']);
      });

      expect(result.current.exercises.map((item) => item.id)).toEqual(['ex-2', 'ex-1']);
      expect(result.current.exercises[0]).toMatchObject({
        name: 'Pull up',
        restTimeAfter: 90,
        setRows: [{ reps: 12, weightKg: 0, setType: 'normal' }],
      });
      expect(result.current.exercises[1].setRows).toEqual([
        { reps: 12, weightKg: 40, setType: 'normal' },
      ]);
    });

    it('falls back to 10 reps and no weight when there is no suggestion', async () => {
      mockWorkoutTemplateService.getSuggestedWeightAndRepsForExercise.mockRejectedValue(
        new Error('nope')
      );
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.addExercises(['ex-1']);
      });

      expect(result.current.exercises[0].setRows).toEqual([
        { reps: 10, weightKg: 0, setType: 'normal' },
      ]);
    });

    it('projects no reps onto a time exercise added to a routine and saves it without time', async () => {
      (fetchByIds as jest.Mock).mockResolvedValue([
        { id: 'ex-plank', name: 'Plank', equipmentType: 'bodyweight', trackingType: 'duration' },
      ]);
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.addExercises(['ex-plank']);
      });

      expect(result.current.exercises[0].setRows).toEqual([
        { reps: 0, weightKg: 0, setType: 'normal' },
      ]);

      act(() => {
        result.current.setWorkoutTitle('Core');
      });
      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          exercises: [
            expect.objectContaining({
              id: 'ex-plank',
              trackingType: 'duration',
              setRows: [{ reps: 0, weightKg: 0, setType: 'normal' }],
            }),
          ],
        })
      );
    });

    it('rejects so that the picker stays open when the exercises cannot be read', async () => {
      (fetchByIds as jest.Mock).mockRejectedValue(new Error('read failed'));
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await expect(result.current.addExercises(['ex-1'])).rejects.toThrow('read failed');
      });

      expect(result.current.exercises).toEqual([]);
    });
  });

  describe('handleSave', () => {
    it('should save workout template in create mode', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm({ onSaveSuccess: mockOnSaveSuccess }));

      act(() => {
        result.current.setWorkoutTitle('New Workout');
        result.current.setDescription('Description');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutUtils.validateWorkoutTitle).toHaveBeenCalledWith('New Workout');
      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: undefined,
        name: 'New Workout',
        description: 'Description',
        workoutInsightsType: 'none',
        type: 'strength',
        icon: undefined,
        exercises: [],
        selectedDays: [],
        planIds: [],
      });
      expect(mockOnSaveSuccess).toHaveBeenCalled();
      expect(result.current.isSaving).toBe(false);
    });

    it('should show error when title is invalid', async () => {
      mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({
        valid: false,
        error: 'titleRequired',
      });

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(result.current.titleError).toBe('createWorkout.validation.titleRequiredMessage');
      expect(mockShowSnackbar).not.toHaveBeenCalled();
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();
    });

    it('should clear the title error when the title changes', async () => {
      mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({
        valid: false,
        error: 'titleRequired',
      });

      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.handleSave();
      });
      expect(result.current.titleError).toBe('createWorkout.validation.titleRequiredMessage');

      act(() => {
        result.current.setWorkoutTitle('Leg day');
      });

      expect(result.current.titleError).toBeNull();
      expect(result.current.workoutTitle).toBe('Leg day');
    });

    it('should save workout template in edit mode', async () => {
      const existingTemplate = {
        ...mockTemplate,
        workoutInsightsType: 'algorithm',
        type: 'calisthenics',
        icon: 'dumbbell',
      };
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: existingTemplate,
        templateExercises: [],
        sets: [],
        schedule: [],
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([
        loadedExercise,
      ] as any);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0, 2]);
      mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([{ planId: 'plan-1' }]),
      } as any);

      const { result } = renderHook(() =>
        useWorkoutForm({ templateId: existingTemplate.id, onSaveSuccess: mockOnSaveSuccess })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.workoutTitle).toBe(existingTemplate.name);
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();

      act(() => {
        result.current.setWorkoutTitle('Updated Workout');
        result.current.setDescription('Updated description');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledTimes(1);
      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: existingTemplate.id,
        name: 'Updated Workout',
        description: 'Updated description',
        workoutInsightsType: 'algorithm',
        type: 'calisthenics',
        icon: 'dumbbell',
        exercises: [
          expect.objectContaining({
            id: 'ex-1',
            label: 'Bench Press',
            restTimeAfter: 120,
            setRows: loadedExercise.setRows,
          }),
        ],
        selectedDays: [0, 2],
        planIds: ['plan-1'],
      });
      expect(mockOnSaveSuccess).toHaveBeenCalledTimes(1);
      expect(mockHandleError).not.toHaveBeenCalled();
      expect(result.current.isSaving).toBe(false);
    });

    it('should trim title and description', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm({ onSaveSuccess: mockOnSaveSuccess }));

      act(() => {
        result.current.setWorkoutTitle('  Trimmed Title  ');
        result.current.setDescription('  Trimmed Description  ');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Trimmed Title',
          description: 'Trimmed Description',
          workoutInsightsType: 'none',
          planIds: [],
        })
      );
      expect(mockOnSaveSuccess).toHaveBeenCalled();
    });

    it('should convert empty trimmed description to undefined', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test Workout');
        result.current.setDescription('   ');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: undefined,
        name: 'Test Workout',
        description: undefined,
        workoutInsightsType: 'none',
        type: 'strength',
        icon: undefined,
        exercises: [],
        selectedDays: [],
        planIds: [],
      });
    });

    it('names the exercise with a missing value instead of saving it', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await act(async () => {
        await result.current.addExercises(['ex-1']);
      });
      act(() => {
        result.current.setWorkoutTitle('Test');
        result.current.updateRows('ex-1', (rows) => [{ ...rows[0], repsText: '' }]);
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockShowSnackbar).toHaveBeenCalledWith('error', expect.anything());
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();
    });

    it('should handle save error', async () => {
      const error = new Error('Save failed');
      mockWorkoutTemplateService.saveTemplate.mockRejectedValue(error);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test Workout');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.saveTemplate',
        expect.objectContaining({ snackbarMessage: 'createWorkout.saveError' })
      );
      expect(result.current.isSaving).toBe(false);
    });

    it('should set isSaving state correctly', async () => {
      let resolveSave: (value: any) => void;
      const savePromise = new Promise<any>((resolve) => {
        resolveSave = resolve;
      });
      mockWorkoutTemplateService.saveTemplate.mockReturnValue(savePromise);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test');
      });

      act(() => {
        result.current.handleSave();
      });

      expect(result.current.isSaving).toBe(true);

      await act(async () => {
        resolveSave!(mockTemplate);
        await savePromise;
      });

      expect(result.current.isSaving).toBe(false);
    });
  });

  describe('arranging exercises', () => {
    const addTwo = async () => {
      (fetchByIds as jest.Mock).mockResolvedValue([
        mockExercise,
        { id: 'ex-2', name: 'Row', equipmentType: 'barbell' },
      ]);
      const { result } = renderHook(() => useWorkoutForm());
      await act(async () => {
        await result.current.addExercises(['ex-1', 'ex-2']);
      });

      return result;
    };

    it('reorders and removes', async () => {
      const result = await addTwo();

      act(() => {
        result.current.applyArrangement({ orderedIds: ['ex-2', 'ex-1'], removedIds: ['ex-1'] });
      });

      expect(result.current.exercises.map((item) => item.id)).toEqual(['ex-2']);
    });

    it('keeps rows, rest, notes and rule in the draft', async () => {
      const result = await addTwo();

      act(() => {
        result.current.updateRows('ex-1', (rows) => [...rows, rows[0]]);
        result.current.setRest('ex-1', 45);
        result.current.setNotes('ex-1', '  slow ');
        result.current.setRule('ex-2', null);
      });

      expect(result.current.draftValue.exercises[0]).toMatchObject({
        id: 'ex-1',
        sets: 2,
        restTimeAfter: 45,
        notes: 'slow',
      });
      expect(result.current.draftValue.exercises[0].setRows).toHaveLength(2);
    });
  });

  describe('setters', () => {
    it('should update workoutTitle', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('New Title');
      });

      expect(result.current.workoutTitle).toBe('New Title');
    });

    it('should update description', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setDescription('New Description');
      });

      expect(result.current.description).toBe('New Description');
    });

    it('should update workoutInsights', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutInsights('algorithm');
      });

      expect(result.current.workoutInsights).toBe('algorithm');
    });

    it('should update focusedField', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setFocusedField('title');
      });

      expect(result.current.focusedField).toBe('title');

      act(() => {
        result.current.setFocusedField(null);
      });

      expect(result.current.focusedField).toBeNull();
    });
  });

  describe('restoreForm', () => {
    const exercise = (id: string) => ({
      id,
      sets: 3,
      reps: 10,
      weight: 40,
      isBodyweight: false,
      notes: 'slow',
    });

    const saved = {
      title: 'Push day',
      description: 'Heavy',
      insights: 'none',
      type: 'strength',
      days: [1, 3],
      planIds: ['plan-live', 'plan-gone'],
      exercises: [exercise('ex-gone'), exercise('ex-1')],
    };

    beforeEach(() => {
      (fetchByIds as jest.Mock).mockResolvedValue([mockExercise]);
      (findLiveIds as jest.Mock).mockResolvedValue(new Set(['plan-live']));
    });

    it('brings the form back without what was deleted since', async () => {
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.restoreForm(saved);
      });

      expect(result.current.workoutTitle).toBe('Push day');
      expect(result.current.selectedDays).toEqual([1, 3]);
      expect(result.current.selectedPlanIds).toEqual(['plan-live']);
      expect(result.current.exercises.map((item) => item.id)).toEqual(['ex-1']);
      expect(result.current.exercises[0]).toMatchObject({ name: 'Bench Press', notes: 'slow' });
      expect(result.current.exercises[0].setRows).toEqual(
        Array(3).fill({ reps: 10, weightKg: 40, setType: 'normal' })
      );
    });

    it('does not apply a restore invalidated while loading', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      let allowed = true;
      await act(async () => {
        const restoring = result.current.restoreForm(saved, () => allowed);
        allowed = false;
        await restoring;
      });
      expect(result.current.workoutTitle).toBe('');
      expect(result.current.exercises).toEqual([]);
    });

    it('empties everything on reset', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await act(async () => {
        await result.current.restoreForm(saved);
      });

      act(() => {
        result.current.resetForm();
      });

      expect(result.current.workoutTitle).toBe('');
      expect(result.current.exercises).toEqual([]);
      expect(result.current.selectedDays).toEqual([]);
    });
  });
});
