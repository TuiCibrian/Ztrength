import {
  getEditFields,
  getExerciseTypeChangeConfirmation,
  getInitialValues,
  saveRecord,
} from '@/components/modals/GenericEditModal/entityEditConfig';
import { ExerciseService } from '@/database/services/ExerciseService';

jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/services/ChatService', () => ({ ChatService: {} }));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { updateExercise: jest.fn(), hasExerciseHistory: jest.fn() },
}));
jest.mock('@/database/services/FoodPortionService', () => ({ FoodPortionService: {} }));
jest.mock('@/database/services/MealService', () => ({ MealService: {} }));
jest.mock('@/database/services/NutritionCheckinService', () => ({ NutritionCheckinService: {} }));
jest.mock('@/database/services/NutritionGoalService', () => ({ NutritionGoalService: {} }));
jest.mock('@/database/services/NutritionService', () => ({ NutritionService: {} }));
jest.mock('@/database/services/UserMetricService', () => ({ UserMetricService: {} }));
jest.mock('@/database/services/WorkoutService', () => ({ WorkoutService: {} }));
jest.mock('@/database/services/WorkoutTemplateService', () => ({ WorkoutTemplateService: {} }));

const updateExercise = ExerciseService.updateExercise as jest.Mock;
const hasExerciseHistory = ExerciseService.hasExerciseHistory as jest.Mock;

const exerciseRecord = (overrides: Record<string, unknown> = {}) =>
  ({
    name: 'Plank',
    description: '',
    muscleGroup: 'core',
    equipmentType: 'bodyweight',
    mechanicType: 'isolation',
    loadMultiplier: 1,
    source: 'user',
    trackingType: null,
    ...overrides,
  }) as never;

describe('exercise edit tracking type field', () => {
  it('offers the picker for own exercises and shows it read-only for bundled ones', () => {
    const own = getEditFields('exercise', undefined, { exerciseSource: 'user' }).find(
      (field) => field.key === 'trackingType'
    );
    const bundled = getEditFields('exercise', undefined, { exerciseSource: 'app' }).find(
      (field) => field.key === 'trackingType'
    );

    expect(own).toMatchObject({ type: 'trackingType', readOnly: false });
    expect(bundled).toMatchObject({ type: 'trackingType', readOnly: true });
  });

  it('shows an old exercise as Weight and reps while keeping its stored value null', async () => {
    const values = await getInitialValues('exercise', exerciseRecord({ trackingType: null }));
    const explicit = await getInitialValues(
      'exercise',
      exerciseRecord({ trackingType: 'duration' })
    );

    expect(values.trackingType).toBeNull();
    expect(explicit.trackingType).toBe('duration');
  });
});

describe('saving the exercise tracking type', () => {
  beforeEach(() => {
    updateExercise.mockReset();
  });

  it('leaves a legacy null type untouched when nothing was picked', async () => {
    await saveRecord('exercise', 'ex-1', { name: 'Plank', trackingType: null });

    const updates = updateExercise.mock.calls[0][1] as Record<string, unknown>;
    expect(updates).not.toHaveProperty('trackingType');
  });

  it('saves the picked type including an explicit Weight and reps', async () => {
    await saveRecord('exercise', 'ex-1', { name: 'Plank', trackingType: 'weight_reps' });
    await saveRecord('exercise', 'ex-1', { name: 'Plank', trackingType: 'duration' });

    expect(updateExercise.mock.calls[0][1]).toMatchObject({ trackingType: 'weight_reps' });
    expect(updateExercise.mock.calls[1][1]).toMatchObject({ trackingType: 'duration' });
  });
});

describe('getExerciseTypeChangeConfirmation', () => {
  beforeEach(() => {
    hasExerciseHistory.mockReset();
  });

  it('asks before changing the type of an exercise with history', async () => {
    hasExerciseHistory.mockResolvedValue(true);

    expect(
      await getExerciseTypeChangeConfirmation(
        'ex-1',
        { trackingType: 'duration' },
        { trackingType: null }
      )
    ).toEqual({
      titleKey: 'exercises.typeChange.title',
      messageKey: 'exercises.typeChange.message',
      confirmLabelKey: 'exercises.typeChange.confirm',
    });
    expect(hasExerciseHistory).toHaveBeenCalledWith('ex-1');
  });

  it('does not ask when the type did not change or stayed legacy null', async () => {
    hasExerciseHistory.mockResolvedValue(true);

    expect(
      await getExerciseTypeChangeConfirmation(
        'ex-1',
        { trackingType: 'duration' },
        { trackingType: 'duration' }
      )
    ).toBeNull();
    expect(
      await getExerciseTypeChangeConfirmation(
        'ex-1',
        { trackingType: null },
        { trackingType: null }
      )
    ).toBeNull();
    expect(hasExerciseHistory).not.toHaveBeenCalled();
  });

  it('does not ask when the exercise has no history', async () => {
    hasExerciseHistory.mockResolvedValue(false);

    expect(
      await getExerciseTypeChangeConfirmation(
        'ex-1',
        { trackingType: 'distance_duration' },
        { trackingType: 'duration' }
      )
    ).toBeNull();
  });
});
