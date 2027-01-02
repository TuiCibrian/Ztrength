import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type Exercise from '@/database/models/Exercise';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { playRecordCue } from '@/services/RecordCueService';
import {
  deriveExerciseRecordSets,
  type RecordSetInput,
  type RecordSetValues,
  type SetRecord,
} from '@/utils/exerciseRecords';
import { handleError } from '@/utils/handleError';
import { trainingRules } from '@/utils/rules/training';

type UseSessionRecordsParams = {
  workoutLogId?: string;
  workoutStartedAt?: number | null;
  sets: readonly EnrichedWorkoutLogSet[];
  exercises: readonly Exercise[];
  bodyWeightKg: number;
  countBothExerciseIds?: ReadonlySet<string>;
  noticesEnabled: boolean;
  soundEnabled: boolean;
};

function toRecordSetInput(set: EnrichedWorkoutLogSet): RecordSetInput {
  return {
    id: set.id,
    weight: set.weight,
    reps: set.reps,
    durationS: set.durationS,
    distanceM: set.distanceM,
    repsInReserve: set.repsInReserve,
    setType: set.setType,
    completionStatus: set.completionStatus,
    setOrder: set.setOrder,
    createdAt: set.createdAt,
  };
}

export function useSessionRecords({
  workoutLogId,
  workoutStartedAt,
  sets,
  exercises,
  bodyWeightKg,
  countBothExerciseIds,
  noticesEnabled,
  soundEnabled,
}: UseSessionRecordsParams) {
  const [historyByExercise, setHistoryByExercise] = useState<Record<string, RecordSetInput[]>>({});
  const inFlight = useRef(new Set<string>());
  const alive = useRef(true);
  const [noticeSetId, setNoticeSetId] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(
    () => () => {
      const timer = noticeTimer.current;
      noticeTimer.current = null;
      if (timer) {
        clearTimeout(timer);
      }
    },
    []
  );

  const exerciseKey = exercises
    .map((exercise) => exercise.id)
    .sort()
    .join('|');
  const exerciseIds = useMemo(() => (exerciseKey ? exerciseKey.split('|') : []), [exerciseKey]);

  useEffect(() => {
    if (!workoutLogId) {
      return;
    }

    const beforeStartedAt = workoutStartedAt ?? Date.now();
    for (const exerciseId of exerciseIds) {
      if (exerciseId in historyByExercise || inFlight.current.has(exerciseId)) {
        continue;
      }

      inFlight.current.add(exerciseId);
      WorkoutAnalytics.getExerciseRecordHistory(exerciseId, workoutLogId, beforeStartedAt)
        .then((rows) => {
          if (alive.current) {
            setHistoryByExercise((previous) =>
              exerciseId in previous ? previous : { ...previous, [exerciseId]: rows }
            );
          }
        })
        .catch((error) => {
          handleError(error, 'useSessionRecords.history', { showSnackbar: false });
        })
        .finally(() => {
          inFlight.current.delete(exerciseId);
        });
    }
  }, [workoutLogId, workoutStartedAt, exerciseIds, historyByExercise]);

  const recordMap = useMemo(() => {
    const records = new Map<string, SetRecord>();
    if (!workoutLogId) {
      return records;
    }

    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const setsByExercise = new Map<string, EnrichedWorkoutLogSet[]>();
    for (const set of sets) {
      if (!exerciseById.has(set.exerciseId)) {
        continue;
      }

      const list = setsByExercise.get(set.exerciseId) ?? [];
      list.push(set);
      setsByExercise.set(set.exerciseId, list);
    }

    for (const [exerciseId, exerciseSets] of setsByExercise.entries()) {
      const history = historyByExercise[exerciseId];
      if (!history) {
        continue;
      }

      const exercise = exerciseById.get(exerciseId)!;
      const derived = deriveExerciseRecordSets({
        exercise: {
          equipmentType: exercise.equipmentType,
          trackingType: exercise.trackingType,
        },
        historySets: history,
        currentSets: exerciseSets.map(toRecordSetInput),
        context: {
          bodyWeightKg,
          countBoth: countBothExerciseIds?.has(exerciseId) === true,
        },
      });
      for (const [setId, record] of derived) {
        records.set(setId, record);
      }
    }

    return records;
  }, [workoutLogId, exercises, sets, historyByExercise, bodyWeightKg, countBothExerciseIds]);

  const evaluateCompletedSet = useCallback(
    (setId: string, values: Partial<RecordSetValues>): SetRecord | null => {
      const target = sets.find((set) => set.id === setId);
      if (!target) {
        return null;
      }

      const exercise = exercises.find((candidate) => candidate.id === target.exerciseId);
      const history = historyByExercise[target.exerciseId];
      if (!exercise || !history) {
        return null;
      }

      const currentSets: RecordSetInput[] = sets
        .filter((set) => set.exerciseId === target.exerciseId)
        .map((set) =>
          set.id === setId
            ? {
                ...toRecordSetInput(set),
                weight: values.weight ?? set.weight,
                reps: values.reps ?? set.reps,
                durationS: values.durationS ?? set.durationS,
                distanceM: values.distanceM ?? set.distanceM,
                repsInReserve: values.repsInReserve ?? set.repsInReserve,
                completionStatus: 'performed',
              }
            : toRecordSetInput(set)
        );
      const derived = deriveExerciseRecordSets({
        exercise: {
          equipmentType: exercise.equipmentType,
          trackingType: exercise.trackingType,
        },
        historySets: history,
        currentSets,
        context: {
          bodyWeightKg,
          countBoth: countBothExerciseIds?.has(target.exerciseId) === true,
        },
      });

      return derived.get(setId) ?? null;
    },
    [sets, exercises, historyByExercise, bodyWeightKg, countBothExerciseIds]
  );

  const showNotice = useCallback(
    (record: SetRecord) => {
      if (!noticesEnabled) {
        return;
      }

      setNoticeSetId(record.setId);
      if (soundEnabled) {
        void playRecordCue();
      }

      if (noticeTimer.current) {
        clearTimeout(noticeTimer.current);
      }

      noticeTimer.current = setTimeout(() => {
        setNoticeSetId(null);
        noticeTimer.current = null;
      }, trainingRules.records.noticeSeconds * 1000);
    },
    [noticesEnabled, soundEnabled]
  );

  const notice = noticesEnabled && noticeSetId ? (recordMap.get(noticeSetId) ?? null) : null;

  return {
    recordMap,
    notice,
    evaluateCompletedSet,
    showNotice,
  };
}
