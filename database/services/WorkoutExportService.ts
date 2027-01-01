import type Exercise from '@/database/models/Exercise';
import { fetchMapByIds } from '@/database/queryByIds';
import i18n from '@/lang/lang';
import { utf8ByteLength } from '@/utils/aiOnboarding/contractParse';
import { MAX_PLAN_BYTES } from '@/utils/aiWorkoutPlan/contract';
import {
  buildPlanExport,
  type ExportLoss,
  type PlanExport,
  planShareUrl,
  type ShareablePlan,
  type ShareableTemplate,
} from '@/utils/aiWorkoutPlan/templateShare';
import {
  parseExerciseTrackingType,
  resolvedTrackingType,
  trackingFields,
} from '@/utils/exerciseTracking';
import { parseProgressionRule } from '@/utils/progressionRuleSchema';
import { formatTrackingDistance, formatTrackingDurationClock } from '@/utils/trackingFormat';
import { dayNameToIndex } from '@/utils/weekdays';

import { WorkoutPlanService } from './WorkoutPlanService';
import { WorkoutTemplateService } from './WorkoutTemplateService';

export type WorkoutExportTarget = { kind: 'workout' | 'plan'; id: string };

export type WorkoutJsonExport = {
  json: string;
  losses: ExportLoss[];
  skippedExercises: number;
  ownExercises: number;
};

export type WorkoutExport = {
  message: string;
  hasLink: boolean;
  file: WorkoutJsonExport | null;
};

type LoadedWorkout = ShareableTemplate & { exerciseNames: string[]; exerciseLines: string[] };

type LoadedPlan = Omit<ShareablePlan, 'workouts'> & { workouts: LoadedWorkout[] };

async function loadWorkout(templateId: string): Promise<LoadedWorkout | null> {
  const { template, templateExercises, sets, schedule } =
    await WorkoutTemplateService.getTemplateWithDetails(templateId);
  if (template.deletedAt) {
    return null;
  }

  const exercises = await fetchMapByIds<Exercise>(
    'exercises',
    'id',
    templateExercises.map((templateExercise) => templateExercise.exerciseId)
  );

  const exercisesBuilt = templateExercises.map((templateExercise) => {
    const exercise = exercises.get(templateExercise.exerciseId);
    const trackingType = parseExerciseTrackingType(exercise?.trackingType);
    const exerciseSets = sets
      .filter((set) => set.templateExerciseId === templateExercise.id)
      .map((set) => ({
        targetReps: set.targetReps,
        targetWeight: set.targetWeight,
        targetDurationS: set.targetDurationS,
        targetDistanceM: set.targetDistanceM,
        restTimeAfter: set.restTimeAfter,
        setType: set.setType,
      }));
    return {
      exerciseId: templateExercise.exerciseId,
      name: exercise?.name,
      trackingType,
      notes: templateExercise.notes,
      groupId: templateExercise.groupId,
      hasProgressionRule: parseProgressionRule(templateExercise.progressionJson) !== null,
      sets: exerciseSets,
    };
  });
  const exerciseLines = exercisesBuilt.map((exercise) => {
    const parsed = parseExerciseTrackingType(exercise.trackingType);
    const name = exercise.name ?? '';
    if (!parsed) {
      return name;
    }

    const fields = trackingFields(parsed);
    const values = new Set<string>();
    for (const set of exercise.sets) {
      const resolved = resolvedTrackingType(parsed, {
        weight: set.targetWeight ?? 0,
        reps: set.targetReps,
        durationS: set.targetDurationS,
        distanceM: set.targetDistanceM,
      });
      if (!resolved) {
        continue;
      }

      const parts = fields.map((field) => {
        if (field === 'duration') {
          return formatTrackingDurationClock(set.targetDurationS ?? 0);
        }

        if (field === 'distance') {
          return formatTrackingDistance(
            parsed,
            set.targetDistanceM ?? 0,
            'metric',
            i18n.resolvedLanguage ?? i18n.language ?? 'en-US'
          );
        }

        if (field === 'reps') {
          return String(set.targetReps);
        }

        return `${set.targetWeight ?? 0} kg`;
      });
      values.add(parts.join(' · '));
    }

    return values.size > 0 ? `${name} — ${[...values].join(', ')}` : name;
  });

  return {
    name: template.name ?? '',
    description: template.description,
    weekDays: schedule.map((entry) => dayNameToIndex(entry.dayOfWeek)).filter((day) => day >= 0),
    exerciseNames: exercisesBuilt.map((exercise) => exercise.name ?? ''),
    exerciseLines,
    exercises: exercisesBuilt,
  };
}

async function loadPlan(planId: string): Promise<LoadedPlan> {
  const snapshot = await WorkoutPlanService.getPlanSnapshot(planId);
  if (!snapshot) {
    throw new Error('Workout plan not found');
  }

  const { plan, memberships } = snapshot;
  const workouts = await Promise.all(
    memberships.map(async (membership) => {
      const workout = await loadWorkout(membership.templateId);
      const weekDays = plan.cycleType === 'weekly' ? membership.weekDays : undefined;

      return workout ? { ...workout, weekDays } : null;
    })
  );

  return {
    name: plan.name,
    description: plan.description,
    difficulty: plan.difficulty,
    workouts: workouts.filter((workout) => workout !== null),
  };
}

async function loadWorkoutAsPlan(templateId: string): Promise<LoadedPlan> {
  const workout = await loadWorkout(templateId);
  if (!workout) {
    throw new Error('Workout not found');
  }

  return { name: workout.name, description: workout.description, workouts: [workout] };
}

function withoutWeekDays(plan: LoadedPlan): LoadedPlan {
  return {
    ...plan,
    workouts: plan.workouts.map((workout) => ({ ...workout, weekDays: undefined })),
  };
}

function toFile(built: PlanExport | null): WorkoutJsonExport | null {
  if (!built) {
    return null;
  }

  const { document, losses, skippedExercises, ownExercises } = built;
  const readable = JSON.stringify(document, null, 2);

  return {
    json: utf8ByteLength(readable) <= MAX_PLAN_BYTES ? readable : JSON.stringify(document),
    losses,
    skippedExercises,
    ownExercises,
  };
}

function shareMessage(plan: LoadedPlan, url: string | null, namesEachWorkout: boolean) {
  return [
    plan.name,
    ...(plan.description ? [plan.description] : []),
    ...plan.workouts.flatMap((workout) => {
      const lines = [
        ...(namesEachWorkout ? [workout.name] : []),
        ...workout.exerciseLines.map((line) => `• ${line}`),
      ];

      return lines.length > 0 ? ['', ...lines] : [];
    }),
    ...(url ? ['', i18n.t('workouts.shareOpenLink'), url] : []),
  ].join('\n');
}

export class WorkoutExportService {
  static async build({ kind, id }: WorkoutExportTarget): Promise<WorkoutExport> {
    const isPlan = kind === 'plan';
    const plan = isPlan ? await loadPlan(id) : await loadWorkoutAsPlan(id);
    const url = planShareUrl(isPlan ? plan : withoutWeekDays(plan));

    return {
      message: shareMessage(plan, url, isPlan),
      hasLink: url !== null,
      file: toFile(buildPlanExport(plan, 'byName')),
    };
  }
}
