import type { DataLogModalVariant } from '@/components/modals/DataLogModal';
import { getDataLogModalTranslations } from '@/components/modals/dataLogModalCopy';
import { kgToDisplay } from '@/utils/unitConversion';

const VARIANTS: DataLogModalVariant[] = [
  'meal',
  'nutrition_log',
  'food',
  'foodPortion',
  'exercise',
  'workoutLog',
  'workoutTemplate',
  'userMetric',
  'nutritionGoal',
  'nutritionCheckin',
  'chatMessage',
  'waterLog',
  'customActivity',
  'routineFolder',
  'restDay',
  'healthReading',
];

const t = ((key: string, options?: unknown) =>
  typeof options === 'object' && options !== null
    ? `${key}|${JSON.stringify(options)}`
    : key) as never;

function copyFor<Variant extends DataLogModalVariant>(
  variant: Variant,
  units: 'metric' | 'imperial' = 'metric'
) {
  return getDataLogModalTranslations(variant, t, {
    units,
    formatEnergyWithUnit: (kcal) => `${kcal} kcal`,
    formatMass: (grams) => `${grams} g`,
  });
}

describe('getDataLogModalTranslations', () => {
  it.each(VARIANTS)(
    'names the list, its menu and its edit and delete actions for %s',
    (variant) => {
      const copy = copyFor(variant);

      expect(copy.title).not.toBe('');
      expect(copy.searchPlaceholder).not.toBe('');
      expect(copy.noItemsText).not.toBe('');
      expect(copy.menuTitle).not.toBe('');
      expect(copy.editTitle).not.toBe('');
      expect(copy.deleteTitle).not.toBe('');
    }
  );

  it('offers favorites only for meals and foods', () => {
    expect(VARIANTS.filter((variant) => copyFor(variant).favorite)).toEqual(['meal', 'food']);
  });

  it('offers duplicating only for what can be duplicated', () => {
    expect(VARIANTS.filter((variant) => copyFor(variant).duplicate).sort()).toEqual([
      'exercise',
      'food',
      'foodPortion',
      'meal',
      'nutrition_log',
      'workoutTemplate',
    ]);
  });

  it('writes calories and macros under a food, a meal and a logged entry', () => {
    const item = {
      id: '1',
      name: 'Oats',
      icon: 'restaurant' as const,
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      calories: 380,
      protein: 13.04,
      carbs: 66,
      fat: 6.9,
      mealId: 'meal-1',
      logId: 'log-1',
      isFavorite: false,
      isAiGenerated: false,
    };

    for (const variant of ['meal', 'food', 'nutrition_log'] as const) {
      const subtitle = copyFor(variant).formatItemSubtitle(item);

      expect(subtitle).toContain('caloriesMacrosFormat');
      expect(subtitle).toContain('"calories":"380 kcal"');
      expect(subtitle).toContain('"protein":13');
    }
  });

  it('reads the exercise subtitle from its muscle group and equipment', () => {
    const subtitle = copyFor('exercise').formatItemSubtitle({
      id: '1',
      name: 'Row',
      icon: 'fitness_center',
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      muscleGroup: 'Back',
      equipmentType: 'Cable',
    });

    expect(subtitle).toContain('exercises.manageExerciseData.detailFormat');
    expect(subtitle).toContain('exercises.muscleGroups.back');
    expect(subtitle).toContain('exercises.equipmentTypes.cable');
  });

  it('shows the chat message preview as its subtitle', () => {
    const subtitle = copyFor('chatMessage').formatItemSubtitle({
      id: 'chat-1',
      name: 'Coach',
      icon: 'chat',
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      messageText: 'Preview',
    });

    expect(subtitle).toBe('Preview');
  });

  it('formats a workout log subtitle with the shown volume in account units', () => {
    const item = {
      id: 'w1',
      name: 'Push Day',
      icon: 'fitness-center',
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      isCompleted: true,
      totalVolume: 1395,
    };
    const metric = copyFor('workoutLog', 'metric').formatItemSubtitle(item);
    const imperial = copyFor('workoutLog', 'imperial').formatItemSubtitle(item);

    expect(metric).toContain('workoutLog.manageWorkoutLogData.statusCompleted');
    expect(metric).toContain('1395');
    expect(metric).toContain('workoutSession.kg');
    expect(imperial).toContain(String(Number(kgToDisplay(1395, 'imperial').toFixed(1))));
    expect(imperial).toContain('workoutSession.lb');
  });

  it('shows a water log volume and a custom activity intensity', () => {
    expect(
      copyFor('waterLog').formatItemSubtitle({
        id: 'w1',
        name: 'Glass',
        icon: 'water-drop',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        amountMl: 250,
        volumeLabel: '250 ml',
      })
    ).toBe('250 ml');
    expect(
      copyFor('customActivity').formatItemSubtitle({
        id: 'a1',
        name: 'Padel',
        icon: 'sports-tennis',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        drawing: 'padel',
        intensity: 'hard',
      })
    ).toBe('workout.activity.effort.hard');
  });

  it('shows folder order, rest day label and health reading values', () => {
    expect(
      copyFor('routineFolder').formatItemSubtitle({
        id: 'f1',
        name: 'Plan',
        icon: 'folder',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        orderIndex: 2,
      })
    ).toContain('"order":3');
    expect(
      copyFor('restDay').formatItemSubtitle({
        id: 'd1',
        name: '18/12/2026',
        icon: 'event-busy',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        dayLabel: '18/12/2026',
      })
    ).toBe('workouts.manageRestDayData.subtitle');
    expect(
      copyFor('healthReading').formatItemSubtitle({
        id: 'h1',
        name: 'Blood pressure',
        icon: 'favorite',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        kind: 'blood_pressure',
        systolic: 121,
        diastolic: 78,
        context: 'Morning',
      })
    ).toBe(
      'common.joinBullet|{"first":"121 / 78 bodyMetrics.manageHealthReadingData.units.blood_pressure","second":"Morning"}'
    );
    expect(
      copyFor('healthReading').formatItemSubtitle({
        id: 'h2',
        name: 'Glucose',
        icon: 'water-drop',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        kind: 'glucose',
        value: 94,
      })
    ).toBe('94 bodyMetrics.manageHealthReadingData.units.glucose');
  });

  it('shows a metric value with its unit', () => {
    expect(
      copyFor('userMetric').formatItemSubtitle({
        id: '1',
        name: 'Weight',
        icon: 'monitor_weight',
        iconColor: '#111111',
        iconBgColor: '#eeeeee',
        metricValue: 80.04,
        metricUnit: 'kg',
      })
    ).toBe('80 kg');
  });

  it('puts a goal target weight in the units the person chose', () => {
    const goal = {
      id: '1',
      name: 'Goal',
      icon: 'restaurant' as const,
      iconColor: '#111111',
      iconBgColor: '#eeeeee',
      goalCalories: 2000,
      goalEatingPhase: 'cut',
      goalTargetWeight: 100,
    };

    expect(copyFor('nutritionGoal', 'metric').formatItemSubtitle(goal)).toContain(
      '"targetWeight":100'
    );
    expect(copyFor('nutritionGoal', 'imperial').formatItemSubtitle(goal)).toContain(
      '"targetWeight":220.5'
    );
  });
});
