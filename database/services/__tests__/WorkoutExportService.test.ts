import { fetchMapByIds } from '@/database/queryByIds';
import { WorkoutExportService } from '@/database/services/WorkoutExportService';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { parseWorkoutPlanText } from '@/utils/aiWorkoutPlan/parse';

jest.mock('@/database/queryByIds', () => ({ fetchMapByIds: jest.fn() }));
jest.mock('@/database/services/WorkoutPlanService', () => ({
  WorkoutPlanService: { getPlanSnapshot: jest.fn() },
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { getTemplateWithDetails: jest.fn() },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));

const details = (
  id: string,
  exerciseId: string,
  { weight = 0, schedule = [] as string[], deleted = false, description = '' } = {}
) => ({
  template: { id, name: `Workout ${id}`, description, deletedAt: deleted ? 1 : undefined },
  templateExercises: [{ id: `${id}-block`, exerciseId }],
  sets: [{ templateExerciseId: `${id}-block`, targetReps: 8, targetWeight: weight }],
  schedule: schedule.map((dayOfWeek) => ({ dayOfWeek })),
});

const TEMPLATES: Record<string, ReturnType<typeof details>> = {
  a: details('a', 'fx-Barbell_Squat', { weight: 100, schedule: ['Wednesday'] }),
  b: details('b', 'own-1'),
  gone: details('gone', 'fx-Leg_Press', { deleted: true }),
};

const NAMES = new Map([
  ['fx-Barbell_Squat', { name: 'Barbell Squat' }],
  ['own-1', { name: 'Sled push' }],
]);

beforeEach(() => {
  jest
    .mocked(WorkoutTemplateService.getTemplateWithDetails)
    .mockImplementation(async (id) => TEMPLATES[id] as never);
  jest.mocked(fetchMapByIds).mockResolvedValue(NAMES as never);
});

describe('WorkoutExportService', () => {
  it('exports one workout with its standalone days and says weights stay behind', async () => {
    const built = await WorkoutExportService.build({ kind: 'workout', id: 'a' });
    const parsed = parseWorkoutPlanText(built.file?.json ?? '');

    expect(built.hasLink).toBe(true);
    expect(built.file).toMatchObject({ losses: ['weights'], skippedExercises: 0 });
    expect(parsed).toMatchObject({
      ok: true,
      plan: { title: 'Workout a', weekDays: [2] },
    });
  });

  it('shares one workout as its name, its exercises and a link without its days', async () => {
    jest
      .mocked(WorkoutTemplateService.getTemplateWithDetails)
      .mockResolvedValueOnce(
        details('a', 'fx-Barbell_Squat', { schedule: ['Wednesday'], description: 'Heavy' }) as never
      );

    const { message } = await WorkoutExportService.build({ kind: 'workout', id: 'a' });
    const lines = message.split('\n');
    const url = decodeURIComponent(lines[lines.length - 1]);

    expect(lines.slice(0, -1)).toEqual([
      'Workout a',
      'Heavy',
      '',
      '• Barbell Squat',
      '',
      'workouts.shareOpenLink',
    ]);
    expect(url).toMatch(/^https:\/\/musclog\.app\/open#workout=/);
    expect(url).toContain('"exerciseSlug":"Barbell_Squat"');
    expect(url).not.toContain('weekdays');
  });

  it('fails for a workout that is gone', async () => {
    await expect(WorkoutExportService.build({ kind: 'workout', id: 'gone' })).rejects.toThrow(
      'Workout not found'
    );
  });

  it('has a file but no link for a workout made only of the person’s own exercises', async () => {
    const built = await WorkoutExportService.build({ kind: 'workout', id: 'b' });

    expect(built.message).toBe('Workout b\n\n• Sled push');
    expect(built.hasLink).toBe(false);
    expect(built.file?.ownExercises).toBe(1);
    expect(built.file?.json).toContain('"exerciseSlug": "Sled push"');
  });

  it('exports a whole weekly plan, skipping a deleted workout', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue({
      plan: { name: 'Split', cycleType: 'weekly', difficulty: 'advanced' },
      memberships: [
        { templateId: 'a', weekDays: [0] },
        { templateId: 'gone', weekDays: [1] },
        { templateId: 'b', weekDays: [3] },
      ],
    } as never);

    const built = await WorkoutExportService.build({ kind: 'plan', id: 'plan-1' });
    const parsed = parseWorkoutPlanText(built.file?.json ?? '');

    expect(parsed).toMatchObject({
      ok: true,
      plan: { title: 'Split', difficulty: 'advanced', weekDays: [0, 3] },
    });
    expect(parsed.ok && parsed.plan.workouts.map((workout) => workout.name)).toEqual([
      'Workout a',
      'Workout b',
    ]);
    expect(built.hasLink).toBe(true);
    expect(built.message).toContain(
      'Split\n\nWorkout a\n• Barbell Squat\n\nWorkout b\n• Sled push'
    );
    expect(built.message).toContain('https://musclog.app/open#workout=');
  });

  it('ignores the weekdays of a rotating plan', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue({
      plan: { name: 'Rotation', cycleType: 'rotating' },
      memberships: [{ templateId: 'a', weekDays: [0] }],
    } as never);

    const built = await WorkoutExportService.build({ kind: 'plan', id: 'plan-2' });

    expect(built.file?.json).not.toContain('weekdays');
    expect(built.file?.losses).toEqual(['weights']);
  });

  it('fails for a plan that is gone', async () => {
    jest.mocked(WorkoutPlanService.getPlanSnapshot).mockResolvedValue(null);

    await expect(WorkoutExportService.build({ kind: 'plan', id: 'none' })).rejects.toThrow(
      'Workout plan not found'
    );
  });

  it('names the time of a timed exercise in the shared routine message', async () => {
    jest.mocked(WorkoutTemplateService.getTemplateWithDetails).mockResolvedValueOnce({
      template: { id: 'timed', name: 'Core', deletedAt: undefined },
      templateExercises: [{ id: 'timed-block', exerciseId: 'fx-Plank' }],
      sets: [
        {
          templateExerciseId: 'timed-block',
          targetReps: 0,
          targetWeight: 0,
          targetDurationS: 90,
        },
      ],
      schedule: [],
    } as never);
    jest
      .mocked(fetchMapByIds)
      .mockResolvedValueOnce(
        new Map([['fx-Plank', { name: 'Plank', trackingType: 'duration' }]]) as never
      );

    const built = await WorkoutExportService.build({ kind: 'workout', id: 'timed' });

    expect(built.message).toContain('• Plank — 1:30');
    expect(built.file?.losses).toEqual([]);
    const fromFile = parseWorkoutPlanText(built.file?.json ?? '');
    expect(fromFile).toMatchObject({
      ok: true,
      plan: {
        workouts: [
          {
            exercises: [
              {
                exerciseSlug: 'Plank',
                sets: 1,
                reps: 0,
                trackingType: 'duration',
                setTargets: [{ durationS: 90 }],
              },
            ],
          },
        ],
      },
    });
    const fromLink = parseWorkoutPlanText(built.message);
    expect(fromLink).toMatchObject({
      ok: true,
      plan: {
        workouts: [
          {
            exercises: [
              {
                exerciseSlug: 'Plank',
                trackingType: 'duration',
                setTargets: [{ durationS: 90 }],
              },
            ],
          },
        ],
      },
    });
  });

  it('names the targets of typed weight-and-reps and reps-only exercises in the shared message', async () => {
    jest.mocked(WorkoutTemplateService.getTemplateWithDetails).mockResolvedValueOnce({
      template: { id: 'typed', name: 'Upper', deletedAt: undefined },
      templateExercises: [
        { id: 'bench-block', exerciseId: 'fx-Bench' },
        { id: 'pushup-block', exerciseId: 'fx-Pushup' },
      ],
      sets: [
        { templateExerciseId: 'bench-block', targetReps: 8, targetWeight: 60 },
        { templateExerciseId: 'bench-block', targetReps: 6, targetWeight: 65 },
        { templateExerciseId: 'pushup-block', targetReps: 12, targetWeight: 0 },
      ],
      schedule: [],
    } as never);
    jest.mocked(fetchMapByIds).mockResolvedValueOnce(
      new Map([
        ['fx-Bench', { name: 'Bench press', trackingType: 'weight_reps' }],
        ['fx-Pushup', { name: 'Push-ups', trackingType: 'reps_only' }],
      ]) as never
    );

    const { message } = await WorkoutExportService.build({ kind: 'workout', id: 'typed' });

    expect(message).toContain('• Bench press — 60 kg · 8, 65 kg · 6');
    expect(message).toContain('• Push-ups — 12');
  });
});
