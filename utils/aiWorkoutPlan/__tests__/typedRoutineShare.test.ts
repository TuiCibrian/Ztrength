import { planDocumentSchema } from '../contract';
import { parseWorkoutPlanText } from '../parse';
import { resolvePlanExercises } from '../resolveExercises';
import { buildPlanExport, planShareUrl, type ShareableTemplate } from '../templateShare';
import { planToRawTemplate } from '../toTemplate';

const planOf = (template: ShareableTemplate) => ({
  name: template.name,
  workouts: [template],
});

const exportOne = (template: ShareableTemplate) => buildPlanExport(planOf(template), 'leaveOut');

const exerciseOf = (template: ShareableTemplate) => {
  const built = exportOne(template);
  expect(built).not.toBeNull();
  expect(planDocumentSchema.safeParse(built?.document).success).toBe(true);
  return built!.document.workouts[0].exercises[0];
};

const parsedExercise = (template: ShareableTemplate) => {
  const built = exportOne(template);
  const parsed = parseWorkoutPlanText(JSON.stringify(built?.document));
  expect(parsed.ok).toBe(true);
  return parsed.ok ? parsed.plan.workouts[0].exercises[0] : null;
};

describe('typed routine targets in the plan export', () => {
  it('keeps duration targets and their type instead of clamping them into reps', () => {
    const template: ShareableTemplate = {
      name: 'Core',
      exercises: [
        {
          exerciseId: 'fx-Plank',
          trackingType: 'duration',
          sets: [
            { targetReps: 0, targetDurationS: 90 },
            { targetReps: 0, targetDurationS: 90 },
          ],
        },
      ],
    };

    const exported = exerciseOf(template);
    expect(exported).toMatchObject({
      exerciseSlug: 'Plank',
      sets: 2,
      reps: 0,
      trackingType: 'duration',
      setTargets: [{ durationS: 90 }, { durationS: 90 }],
    });
    expect(exported.reps).not.toBe(1);

    const parsed = parsedExercise(template);
    expect(parsed).toMatchObject({
      exerciseSlug: 'Plank',
      sets: 2,
      reps: 0,
      trackingType: 'duration',
      setTargets: [{ durationS: 90 }, { durationS: 90 }],
    });
  });

  it.each([
    [
      'duration_weight',
      'duration_weight',
      [{ targetReps: 0, targetDurationS: 75, targetWeight: 15 }],
      [{ durationS: 75 }],
    ],
    [
      'distance_duration',
      'distance_duration',
      [{ targetReps: 0, targetDurationS: 300, targetDistanceM: 1200.5 }],
      [{ durationS: 300, distanceM: 1200.5 }],
    ],
    [
      'distance_weight',
      'distance_weight',
      [{ targetReps: 0, targetDistanceM: 120, targetWeight: 20 }],
      [{ distanceM: 120 }],
    ],
  ] as const)('keeps %s targets', (type, expectedType, sets, expectedTargets) => {
    const template: ShareableTemplate = {
      name: type,
      exercises: [
        {
          exerciseId: `fx-${expectedType}`,
          trackingType: type,
          sets: [...sets],
        },
      ],
    };

    expect(exerciseOf(template)).toMatchObject({
      sets: 1,
      reps: 0,
      trackingType: expectedType,
      setTargets: expectedTargets,
    });
    expect(parsedExercise(template)).toMatchObject({
      sets: 1,
      reps: 0,
      trackingType: expectedType,
      setTargets: expectedTargets,
    });
  });

  it('keeps different typed targets set by set', () => {
    const template: ShareableTemplate = {
      name: 'Intervals',
      exercises: [
        {
          exerciseId: 'fx-Hang',
          trackingType: 'duration',
          sets: [
            { targetReps: 0, targetDurationS: 30 },
            { targetReps: 0, targetDurationS: 45 },
            { targetReps: 0, targetDurationS: 60 },
          ],
        },
      ],
    };

    expect(parsedExercise(template)?.setTargets).toEqual([
      { durationS: 30 },
      { durationS: 45 },
      { durationS: 60 },
    ]);
  });

  it('reports weights as lost for weighted typed routines', () => {
    const built = exportOne({
      name: 'Loaded carry',
      exercises: [
        {
          exerciseId: 'fx-Carry',
          trackingType: 'distance_weight',
          sets: [{ targetReps: 0, targetDistanceM: 100, targetWeight: 20 }],
        },
      ],
    });

    expect(built?.losses).toContain('weights');
    expect(built?.document.workouts[0].exercises[0]).toMatchObject({
      trackingType: 'distance_weight',
      setTargets: [{ distanceM: 100 }],
    });
  });

  it('keeps legacy reps targets on a typed exercise as reps', () => {
    const template: ShareableTemplate = {
      name: 'Old plank',
      exercises: [
        {
          exerciseId: 'fx-Plank',
          trackingType: 'duration',
          sets: [{ targetReps: 10 }, { targetReps: 12 }],
        },
      ],
    };

    expect(exerciseOf(template)).toMatchObject({
      reps: 12,
      minReps: 10,
      trackingType: 'duration',
    });
    expect(exerciseOf(template).setTargets).toBeUndefined();
    expect(parsedExercise(template)).toMatchObject({
      reps: 12,
      minReps: 10,
      trackingType: 'duration',
    });
  });

  it('keeps a mixed routine where one set is typed and another is a legacy reps set', () => {
    const template: ShareableTemplate = {
      name: 'Mixed',
      exercises: [
        {
          exerciseId: 'fx-Plank',
          trackingType: 'duration',
          sets: [{ targetReps: 0, targetDurationS: 90 }, { targetReps: 12 }],
        },
      ],
    };

    expect(parsedExercise(template)).toMatchObject({
      trackingType: 'duration',
      setTargets: [{ durationS: 90 }, { reps: 12 }],
    });
  });

  it('leaves a null-typed routine in the old v8 shape', () => {
    const exported = exerciseOf({
      name: 'V8',
      exercises: [
        {
          exerciseId: 'fx-Leg_Press',
          trackingType: null,
          sets: [{ targetReps: 10, targetWeight: 0 }],
        },
      ],
    });

    expect(exported).toEqual({ exerciseSlug: 'Leg_Press', sets: 1, reps: 10 });
  });

  it('still reads an old v8 export with no typed fields', () => {
    const v8 = {
      schema: 'musclog-workout-plan',
      version: 1,
      title: 'V8 plan',
      workouts: [
        {
          name: 'Legs',
          exercises: [{ exerciseSlug: 'Plank', sets: 2, reps: 12, minReps: 8 }],
        },
      ],
    };

    const parsed = parseWorkoutPlanText(JSON.stringify(v8));
    expect(parsed.ok && parsed.plan.workouts[0].exercises[0]).toEqual({
      exerciseSlug: 'Plank',
      sets: 2,
      reps: 12,
      minReps: 8,
    });
    expect(parsed.ok && parsed.plan.workouts[0].exercises[0]).not.toHaveProperty('trackingType');
    expect(parsed.ok && parsed.plan.workouts[0].exercises[0]).not.toHaveProperty('setTargets');
  });

  it('survives a shared link round trip and reaches the raw template', () => {
    const template: ShareableTemplate = {
      name: 'Core',
      exercises: [
        {
          exerciseId: 'fx-Plank',
          trackingType: 'duration',
          sets: [{ targetReps: 0, targetDurationS: 90 }],
        },
      ],
    };
    const link = planShareUrl(planOf(template)) ?? '';
    const parsed = parseWorkoutPlanText(link);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }

    const resolved = resolvePlanExercises(parsed.plan, [
      { exerciseSlug: 'Plank', names: ['Plank'] },
    ]);
    const { template: raw } = planToRawTemplate(parsed.plan, resolved.workouts);

    expect(raw.exercises).toEqual([
      expect.objectContaining({
        exerciseId: 'fx-Plank',
        sets: 1,
        reps: 0,
        trackingType: 'duration',
        setTargets: [{ durationS: 90 }],
      }),
    ]);
  });
});
