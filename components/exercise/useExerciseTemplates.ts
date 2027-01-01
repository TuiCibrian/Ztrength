import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useState } from 'react';

import { database } from '@/database';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import WorkoutTemplateExercise from '@/database/models/WorkoutTemplateExercise';
import { useKeyedState } from '@/hooks/useKeyedState';

export type ExerciseTemplateItem = {
  id: string;
  name: string;
  description: string | null;
};

export type ExerciseTemplatesLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: ExerciseTemplateItem[] };

async function loadTemplates(exerciseId: string): Promise<ExerciseTemplateItem[]> {
  const templateExercises = await database
    .get<WorkoutTemplateExercise>('workout_template_exercises')
    .query(Q.where('exercise_id', exerciseId), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  const templateIds = [...new Set(templateExercises.map((row) => row.templateId))];
  if (templateIds.length === 0) {
    return [];
  }

  const templates = await database
    .get<WorkoutTemplate>('workout_templates')
    .query(Q.where('id', Q.oneOf(templateIds)), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  return templates.map((template) => ({
    id: template.id,
    name: template.name ?? '',
    description: template.description ?? null,
  }));
}

export function useExerciseTemplates(exerciseId: string | null, enabled: boolean) {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useKeyedState<ExerciseTemplatesLoadState>(
    () => (enabled && exerciseId ? { status: 'loading' } : { status: 'idle' }),
    [enabled, exerciseId, reloadKey]
  );

  useEffect(() => {
    if (!enabled || !exerciseId) {
      return;
    }

    let cancelled = false;
    loadTemplates(exerciseId)
      .then((items) => {
        if (!cancelled) {
          setState({ status: 'ready', items });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: 'error' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, exerciseId, reloadKey, setState]);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  return { state, retry };
}
