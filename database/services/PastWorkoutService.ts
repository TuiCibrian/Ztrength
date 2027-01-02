import { type Model, Q } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';

import { DEFAULT_WORKOUT_TYPE } from '@/constants/workoutTypes';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import type WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import type WorkoutTemplateSet from '@/database/models/WorkoutTemplateSet';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { loadWorkoutEnergyProfile } from '@/database/services/workoutEnergyProfile';
import i18n from '@/lang/lang';
import { writeWorkoutToHealthConnect } from '@/services/healthConnectWorkout';
import { replanTrainingNotifications } from '@/services/notificationReplan';
import { getActiveWorkoutLogId } from '@/utils/activeWorkoutStorage';
import {
  type ExerciseTrackingType,
  parseExerciseTrackingType,
  trackingFields,
  trackingValuesProblem,
} from '@/utils/exerciseTracking';
import { normalizeNote } from '@/utils/noteText';
import {
  buildPastWorkoutWindow,
  isPastWorkoutInFuture,
  type PastWorkoutDraft,
  type PastWorkoutDraftExercise,
  type PastWorkoutDraftSet,
  pastWorkoutOverlapsActive,
  pastWorkoutOverlapsWorkout,
} from '@/utils/pastWorkout';
import { trainingRules } from '@/utils/rules/training';
import { writeSetEffort } from '@/utils/setEffort';
import { isStrengthWorkout } from '@/utils/trainingStats/day';
import { calculateSessionVolumeFromSets, type ExerciseVolumeData } from '@/utils/workoutCalculator';
import {
  estimateWorkoutKcalFromSets,
  type WorkoutEnergyProfile,
} from '@/utils/workoutKcalEstimate';
import {
  isPerformedWorkoutSet,
  isWorkoutSetType,
  type WorkoutSetType,
} from '@/utils/workoutSetCompletion';

export type PastWorkoutTemplateCandidate = {
  id: string;
  name: string;
  exerciseCount: number;
};

export type PastWorkoutRepeatCandidate = {
  id: string;
  name: string;
  startedAt: number;
  completedAt: number;
  exerciseCount: number;
};

export type PastWorkoutTimingInput = {
  day: Date;
  startMinutes: number;
  durationMinutes: number;
  now?: number;
};

export type PastWorkoutOverlap = {
  id: string;
  name: string;
  startedAt: number;
  completedAt: number;
};

export type PastWorkoutTimingCheck = {
  startedAt: number;
  completedAt: number;
  timezone: string;
  future: boolean;
  overlapsActive: boolean;
  overlappingWorkouts: PastWorkoutOverlap[];
};

export type PastWorkoutSaveSet = {
  weightKg: number;
  reps: number;
  partials?: number;
  restTimeAfter?: number;
  repsInReserve?: number;
  rirRecorded?: boolean;
  durationS?: number;
  distanceM?: number;
  setType?: string;
  setNote?: string;
};

export type PastWorkoutSaveExercise = {
  exerciseId: string;
  notes?: string;
  groupId?: string;
  templateExerciseId?: string;
  sets: readonly PastWorkoutSaveSet[];
};

export type PastWorkoutSaveInput = {
  day: Date;
  startMinutes: number;
  durationMinutes: number;
  workoutName: string;
  templateId?: string;
  type?: string;
  icon?: string;
  notes?: string;
  exercises: readonly PastWorkoutSaveExercise[];
  now?: number;
};

export type PastWorkoutSaveResult = {
  workoutLogId: string;
  startedAt: number;
  completedAt: number;
  externalId?: string;
};

export type PastWorkoutErrorCode =
  | 'invalid-duration'
  | 'future'
  | 'overlaps-active'
  | 'no-sets'
  | 'missing-exercise'
  | 'invalid-set';

export class PastWorkoutSaveError extends Error {
  readonly code: PastWorkoutErrorCode;

  constructor(code: PastWorkoutErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PastWorkoutSaveError';
    this.code = code;
  }
}

type NormalizedSet = {
  weight: number;
  reps: number;
  durationS?: number;
  distanceM?: number;
  partials: number;
  restTimeAfter: number;
  repsInReserve: number | null;
  setType: WorkoutSetType;
  setNote?: string;
};

type NormalizedExercise = {
  exercise: Exercise;
  trackingType: ExerciseTrackingType | null;
  notes?: string;
  groupId?: string;
  templateExerciseId?: string;
  sets: NormalizedSet[];
};

const MAX_REPS = 999;

async function readActiveWorkoutStartedAt(): Promise<number | null> {
  const activeId = await getActiveWorkoutLogId();
  if (!activeId) {
    return null;
  }

  try {
    const log = await database.get<WorkoutLog>('workout_logs').find(activeId);
    if (log.deletedAt || log.completedAt) {
      return null;
    }

    return log.startedAt;
  } catch {
    return null;
  }
}

function defaultDraftSet(fields: readonly string[], durationS?: number, distanceM?: number) {
  return {
    key: randomUUID(),
    weightKg: 0,
    reps: fields.includes('reps') ? 10 : 0,
    partials: 0,
    restTimeAfter: 0,
    repsInReserve: 0,
    rirRecorded: false,
    ...(fields.includes('duration') ? { durationS } : {}),
    ...(fields.includes('distance') ? { distanceM } : {}),
    setType: 'normal',
  } satisfies PastWorkoutDraftSet;
}

export class PastWorkoutService {
  static async listRoutineCandidates(): Promise<PastWorkoutTemplateCandidate[]> {
    const templates = await database
      .get<WorkoutTemplate>('workout_templates')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('is_archived', Q.eq(false)),
        Q.sortBy('created_at', Q.desc)
      )
      .fetch();

    if (templates.length === 0) {
      return [];
    }

    const rows = await fetchByIds<WorkoutTemplateExercise>(
      'workout_template_exercises',
      'template_id',
      templates.map((template) => template.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.templateId, (counts.get(row.templateId) ?? 0) + 1);
    }

    return templates.map((template) => ({
      id: template.id,
      name: template.name,
      exerciseCount: counts.get(template.id) ?? 0,
    }));
  }

  static async listRepeatCandidates(limit = 30): Promise<PastWorkoutRepeatCandidate[]> {
    const logs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('started_at', Q.desc)
      )
      .fetch();
    const strengthLogs = logs
      .filter((log) =>
        isStrengthWorkout({
          completedAt: log.completedAt ?? null,
          type: log.type ?? null,
          activity: log.activity ?? null,
        })
      )
      .slice(0, limit);

    if (strengthLogs.length === 0) {
      return [];
    }

    const logExercises = await fetchByIds<WorkoutLogExercise>(
      'workout_log_exercises',
      'workout_log_id',
      strengthLogs.map((log) => log.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const counts = new Map<string, number>();
    for (const row of logExercises) {
      counts.set(row.workoutLogId, (counts.get(row.workoutLogId) ?? 0) + 1);
    }

    return strengthLogs.map((log) => ({
      id: log.id,
      name: log.workoutName || i18n.t('freeTraining.workoutName'),
      startedAt: log.startedAt,
      completedAt: log.completedAt!,
      exerciseCount: counts.get(log.id) ?? 0,
    }));
  }

  static async buildDraftFromTemplate(templateId: string): Promise<PastWorkoutDraft> {
    const template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);
    if (template.deletedAt) {
      throw new Error('Routine not found');
    }

    const templateExercises = await database
      .get<WorkoutTemplateExercise>('workout_template_exercises')
      .query(
        Q.where('template_id', templateId),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('exercise_order', Q.asc)
      )
      .fetch();
    const templateSets = await fetchByIds<WorkoutTemplateSet>(
      'workout_template_sets',
      'template_exercise_id',
      templateExercises.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const exercisesById = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      templateExercises.map((row) => row.exerciseId),
      Q.where('deleted_at', Q.eq(null))
    );
    const setsByTemplateExercise = new Map<string, WorkoutTemplateSet[]>();
    for (const set of templateSets) {
      const list = setsByTemplateExercise.get(set.templateExerciseId) ?? [];
      list.push(set);
      setsByTemplateExercise.set(set.templateExerciseId, list);
    }

    const exercises: PastWorkoutDraftExercise[] = [];
    for (const templateExercise of templateExercises) {
      const exercise = exercisesById.get(templateExercise.exerciseId);
      if (!exercise) {
        continue;
      }

      const trackingType = parseExerciseTrackingType(exercise.trackingType);
      const fields = trackingFields(trackingType);
      const sets = (setsByTemplateExercise.get(templateExercise.id) ?? [])
        .sort((a, b) => a.setOrder - b.setOrder)
        .map((set) => ({
          key: randomUUID(),
          weightKg: fields.includes('weight') ? (set.targetWeight ?? 0) : 0,
          reps: fields.includes('reps') ? (set.targetReps ?? 0) : 0,
          partials: 0,
          restTimeAfter: set.restTimeAfter ?? 0,
          repsInReserve: 0,
          rirRecorded: false,
          ...(fields.includes('duration')
            ? {
                durationS:
                  typeof set.targetDurationS === 'number' ? set.targetDurationS : undefined,
              }
            : {}),
          ...(fields.includes('distance')
            ? {
                distanceM:
                  typeof set.targetDistanceM === 'number' ? set.targetDistanceM : undefined,
              }
            : {}),
          setType: set.setType ?? 'normal',
        }));

      exercises.push({
        key: templateExercise.id,
        exerciseId: exercise.id,
        name: exercise.name,
        trackingType,
        equipmentType: exercise.equipmentType ?? null,
        notes: templateExercise.notes,
        groupId: templateExercise.groupId,
        templateExerciseId: templateExercise.id,
        sets,
      });
    }

    return {
      source: 'routine',
      sourceId: template.id,
      workoutName: template.name,
      templateId: template.id,
      type: template.type ?? DEFAULT_WORKOUT_TYPE,
      icon: template.icon,
      exercises,
    };
  }

  static async buildDraftFromWorkout(workoutId: string): Promise<PastWorkoutDraft> {
    const log = await database.get<WorkoutLog>('workout_logs').find(workoutId);
    if (log.deletedAt) {
      throw new Error('Workout not found');
    }

    const logExercises = await database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(
        Q.where('workout_log_id', workoutId),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('exercise_order', Q.asc)
      )
      .fetch();
    const logSets = await fetchByIds<WorkoutLogSet>(
      'workout_log_sets',
      'log_exercise_id',
      logExercises.map((row) => row.id),
      Q.where('deleted_at', Q.eq(null))
    );
    const exercisesById = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      logExercises.map((row) => row.exerciseId)
    );
    const setsByLogExercise = new Map<string, WorkoutLogSet[]>();
    for (const set of logSets.filter(isPerformedWorkoutSet)) {
      const list = setsByLogExercise.get(set.logExerciseId) ?? [];
      list.push(set);
      setsByLogExercise.set(set.logExerciseId, list);
    }

    const exercises: PastWorkoutDraftExercise[] = [];
    for (const logExercise of logExercises) {
      const exercise = exercisesById.get(logExercise.exerciseId);
      const sets = (setsByLogExercise.get(logExercise.id) ?? []).sort(
        (a, b) => a.setOrder - b.setOrder
      );
      if (!exercise || sets.length === 0) {
        continue;
      }

      exercises.push({
        key: logExercise.id,
        exerciseId: exercise.id,
        name: exercise.name,
        trackingType: parseExerciseTrackingType(exercise.trackingType),
        equipmentType: exercise.equipmentType ?? null,
        notes: logExercise.notes,
        groupId: logExercise.groupId,
        templateExerciseId: logExercise.templateExerciseId,
        sets: sets.map((set) => ({
          key: randomUUID(),
          weightKg: set.weight ?? 0,
          reps: set.reps ?? 0,
          partials: set.partials ?? 0,
          restTimeAfter: set.restTimeAfter ?? 0,
          repsInReserve: set.repsInReserve ?? 0,
          rirRecorded: set.rirRecorded ?? false,
          durationS: set.durationS,
          distanceM: set.distanceM,
          setType: set.setType ?? 'normal',
          setNote: set.setNote,
        })),
      });
    }

    return {
      source: 'workout',
      sourceId: log.id,
      workoutName: log.workoutName || i18n.t('freeTraining.workoutName'),
      templateId: log.templateId,
      type: log.type ?? 'free',
      icon: log.icon,
      exercises,
    };
  }

  static async buildExerciseDrafts(
    exerciseIds: readonly string[]
  ): Promise<PastWorkoutDraftExercise[]> {
    const exercisesById = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      exerciseIds,
      Q.where('deleted_at', Q.eq(null))
    );
    const drafts: PastWorkoutDraftExercise[] = [];
    for (const exerciseId of exerciseIds) {
      const exercise = exercisesById.get(exerciseId);
      if (!exercise) {
        continue;
      }

      const trackingType = parseExerciseTrackingType(exercise.trackingType);
      const fields = trackingFields(trackingType);
      drafts.push({
        key: randomUUID(),
        exerciseId: exercise.id,
        name: exercise.name,
        trackingType,
        equipmentType: exercise.equipmentType ?? null,
        sets: [defaultDraftSet(fields)],
      });
    }

    return drafts;
  }

  static async checkTiming(input: PastWorkoutTimingInput): Promise<PastWorkoutTimingCheck> {
    const now = input.now ?? Date.now();
    const window = buildPastWorkoutWindow(input.day, input.startMinutes, input.durationMinutes);
    if (!window || input.durationMinutes > trainingRules.pastWorkout.maxDurationHours * 60) {
      throw new PastWorkoutSaveError('invalid-duration');
    }

    const activeStartedAt = await readActiveWorkoutStartedAt();
    const rows = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('started_at', Q.lte(window.completedAt)),
        Q.where('completed_at', Q.gte(window.startedAt))
      )
      .fetch();
    const overlappingWorkouts = rows
      .filter(
        (row) =>
          typeof row.completedAt === 'number' &&
          pastWorkoutOverlapsWorkout(window, {
            startedAt: row.startedAt,
            completedAt: row.completedAt,
          })
      )
      .map((row) => ({
        id: row.id,
        name: row.workoutName || i18n.t('freeTraining.workoutName'),
        startedAt: row.startedAt,
        completedAt: row.completedAt!,
      }))
      .sort((a, b) => a.startedAt - b.startedAt);

    return {
      startedAt: window.startedAt,
      completedAt: window.completedAt,
      timezone: window.timezone,
      future: isPastWorkoutInFuture(window, now),
      overlapsActive: pastWorkoutOverlapsActive(window, activeStartedAt, now),
      overlappingWorkouts,
    };
  }

  static async savePastWorkout(input: PastWorkoutSaveInput): Promise<PastWorkoutSaveResult> {
    const now = input.now ?? Date.now();
    const timing = await this.checkTiming({
      day: input.day,
      startMinutes: input.startMinutes,
      durationMinutes: input.durationMinutes,
      now,
    });
    if (timing.future) {
      throw new PastWorkoutSaveError('future');
    }

    if (timing.overlapsActive) {
      throw new PastWorkoutSaveError('overlaps-active');
    }

    const submittedExercises = input.exercises.filter((exercise) => exercise.sets.length > 0);
    if (submittedExercises.length === 0) {
      throw new PastWorkoutSaveError('no-sets');
    }

    const exercisesById = await fetchMapByIds<Exercise>(
      'exercises',
      'id',
      submittedExercises.map((exercise) => exercise.exerciseId)
    );
    const normalizedExercises: NormalizedExercise[] = [];
    for (const submitted of submittedExercises) {
      const exercise = exercisesById.get(submitted.exerciseId);
      if (!exercise) {
        throw new PastWorkoutSaveError(
          'missing-exercise',
          `Exercise ${submitted.exerciseId} not found`
        );
      }

      const trackingType = parseExerciseTrackingType(exercise.trackingType);
      const fields = trackingFields(trackingType);
      const sets: NormalizedSet[] = [];
      for (const set of submitted.sets) {
        const values = {
          weight: fields.includes('weight') ? set.weightKg : 0,
          reps: fields.includes('reps') ? set.reps : 0,
          durationS: fields.includes('duration') ? set.durationS : undefined,
          distanceM: fields.includes('distance') ? set.distanceM : undefined,
        };
        if (trackingValuesProblem(trackingType, values) !== null) {
          throw new PastWorkoutSaveError(
            'invalid-set',
            `Invalid set for exercise ${submitted.exerciseId}`
          );
        }

        const partials = fields.includes('reps') ? (set.partials ?? 0) : 0;
        if (
          !Number.isFinite(partials) ||
          !Number.isInteger(partials) ||
          partials < 0 ||
          partials > MAX_REPS
        ) {
          throw new PastWorkoutSaveError('invalid-set', 'Invalid partial reps');
        }

        const rest = set.restTimeAfter ?? 0;
        if (!Number.isFinite(rest) || rest < 0) {
          throw new PastWorkoutSaveError('invalid-set', 'Invalid rest time');
        }

        const rated =
          set.rirRecorded === true ||
          (set.rirRecorded === undefined &&
            typeof set.repsInReserve === 'number' &&
            Number.isFinite(set.repsInReserve) &&
            set.repsInReserve > 0);
        if (rated && (!Number.isFinite(set.repsInReserve) || (set.repsInReserve ?? -1) < 0)) {
          throw new PastWorkoutSaveError('invalid-set', 'Invalid effort');
        }

        sets.push({
          weight: fields.includes('weight') ? set.weightKg : 0,
          reps: fields.includes('reps') ? set.reps : 0,
          durationS: fields.includes('duration') ? set.durationS : undefined,
          distanceM: fields.includes('distance') ? set.distanceM : undefined,
          partials: fields.includes('reps') ? partials : 0,
          restTimeAfter: Math.round(rest),
          repsInReserve: rated ? (set.repsInReserve ?? null) : null,
          setType: isWorkoutSetType(set.setType) ? set.setType : 'normal',
          setNote: normalizeNote(set.setNote),
        });
      }

      normalizedExercises.push({
        exercise,
        trackingType,
        notes: normalizeNote(submitted.notes),
        groupId: submitted.groupId,
        templateExerciseId: submitted.templateExerciseId,
        sets,
      });
    }

    const workoutName = input.workoutName.trim() || i18n.t('freeTraining.workoutName');
    const workoutType = input.type ?? (input.templateId ? DEFAULT_WORKOUT_TYPE : ('free' as const));
    const [bodyWeightKg, profile] = await Promise.all([
      UserMetricService.getUserBodyWeightKgForVolume(),
      loadWorkoutEnergyProfile().catch(() => null as WorkoutEnergyProfile | null),
    ]);
    const volumeExerciseById = new Map<string, ExerciseVolumeData>(
      normalizedExercises.map(({ exercise, trackingType }) => [
        exercise.id,
        {
          equipmentType: exercise.equipmentType,
          trackingType,
        },
      ])
    );
    const performedSets = normalizedExercises.flatMap(({ exercise, sets }) =>
      sets.map((set) => ({
        exerciseId: exercise.id,
        weight: set.weight,
        reps: set.reps,
        repsInReserve: set.repsInReserve ?? 0,
        durationS: set.durationS,
        distanceM: set.distanceM,
        completionStatus: 'performed' as const,
        setType: set.setType,
      }))
    );
    const totalVolume = calculateSessionVolumeFromSets(
      performedSets,
      volumeExerciseById,
      bodyWeightKg,
      { onlyCompletedSets: true }
    );
    const estimatedKcal = profile
      ? estimateWorkoutKcalFromSets(
          profile,
          performedSets.map((set) => ({
            exerciseId: set.exerciseId,
            weight: set.weight,
            reps: set.reps,
            durationS: set.durationS,
            completionStatus: set.completionStatus,
          })),
          normalizedExercises.map(({ exercise }) => exercise)
        )
      : 0;

    const workoutLogId = await database.write(async () => {
      const log = database.get<WorkoutLog>('workout_logs').prepareCreate((record) => {
        record.workoutName = workoutName;
        record.templateId = input.templateId;
        record.type = workoutType;
        record.icon = input.icon;
        record.startedAt = timing.startedAt;
        record.completedAt = timing.completedAt;
        record.timezone = timing.timezone;
        record.totalVolume = totalVolume;
        record.caloriesBurned = estimatedKcal > 0 ? estimatedKcal : undefined;
        record.notes = normalizeNote(input.notes);
        record.exhaustionLevel = undefined;
        record.workoutScore = undefined;
        record.createdAt = now;
        record.updatedAt = now;
      });
      const operations: Model[] = [log];
      let setOrder = 0;

      normalizedExercises.forEach((entry, exerciseOrder) => {
        const logExercise = database
          .get<WorkoutLogExercise>('workout_log_exercises')
          .prepareCreate((record) => {
            record.workoutLogId = log.id;
            record.exerciseId = entry.exercise.id;
            record.templateExerciseId = entry.templateExerciseId;
            record.notes = entry.notes;
            record.exerciseOrder = exerciseOrder;
            record.groupId = entry.groupId;
            record.createdAt = now;
            record.updatedAt = now;
          });
        operations.push(logExercise);

        for (const set of entry.sets) {
          setOrder += 1;
          operations.push(
            database.get<WorkoutLogSet>('workout_log_sets').prepareCreate((record) => {
              record.logExerciseId = logExercise.id;
              record.reps = set.reps;
              record.weight = set.weight;
              record.durationS = set.durationS;
              record.distanceM = set.distanceM;
              record.partials = set.partials;
              record.setNote = set.setNote;
              record.restTimeAfter = set.restTimeAfter;
              writeSetEffort(record, set.repsInReserve);
              record.difficultyLevel = undefined;
              record.completionStatus = 'performed';
              record.setType = set.setType;
              record.setOrder = setOrder;
              record.createdAt = now;
              record.updatedAt = now;
            })
          );
        }
      });

      await database.batch(...operations);
      return log.id;
    });

    let externalId: string | undefined;
    try {
      const units = await SettingsService.getUnits();
      const segmentItems = normalizedExercises.map(({ exercise, sets }) => ({
        exerciseName: exercise.name ?? 'Exercise',
        totalReps: sets.reduce((sum, set) => sum + set.reps, 0),
        sets: sets.map((set) => ({ reps: set.reps, weight: set.weight })),
      }));
      const hcRecordId = await writeWorkoutToHealthConnect({
        workoutName,
        startedAt: timing.startedAt,
        completedAt: timing.completedAt,
        activeDurationMs: timing.completedAt - timing.startedAt,
        totalVolume,
        caloriesBurned: estimatedKcal > 0 ? estimatedKcal : undefined,
        workoutType,
        units,
        segmentItems,
      });

      if (hcRecordId) {
        await database.write(async () => {
          const log = await database.get<WorkoutLog>('workout_logs').find(workoutLogId);
          await log.update((record) => {
            record.externalId = hcRecordId;
          });
        });
        externalId = hcRecordId;
      }
    } catch (error) {
      console.warn('[PastWorkoutService] Health Connect write failed:', error);
    }

    replanTrainingNotifications();
    return {
      workoutLogId,
      startedAt: timing.startedAt,
      completedAt: timing.completedAt,
      ...(externalId ? { externalId } : {}),
    };
  }
}
