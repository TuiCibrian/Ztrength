import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Units } from '@/constants/settings';
import type ExerciseUserSettings from '@/database/models/ExerciseUserSettings';
import {
  countBothExerciseIdsOf,
  ExerciseUserSettingsService,
  weightUnitOverridesOf,
} from '@/database/services/ExerciseUserSettingsService';
import { useActiveGym } from '@/hooks/useActiveGym';
import { useSettings } from '@/hooks/useSettings';
import { type BodyweightRepCeiling, storedRepCeiling } from '@/utils/bodyweightRepCeiling';
import {
  isWeightUnitOverride,
  resolveWeightUnits,
  type WeightUnitOverride,
} from '@/utils/unitConversion';

const SETTINGS_COLUMNS = ['weight_unit', 'note', 'rep_ceiling', 'count_both', 'updated_at'];

export interface ExerciseSettingsView {
  weightUnit: WeightUnitOverride | undefined;
  note: string | undefined;
  repCeiling: BodyweightRepCeiling | undefined;
  countBoth: boolean;
}

export interface UseExerciseUserSettingsResult {
  get: (exerciseId: string | undefined) => ExerciseSettingsView;
  weightUnitByExerciseId: ReadonlyMap<string, WeightUnitOverride>;
  countBothExerciseIds: ReadonlySet<string>;
  unitsFor: (exerciseId: string | undefined) => Units;
  isLoading: boolean;
}

const NO_SETTINGS: ExerciseSettingsView = {
  weightUnit: undefined,
  note: undefined,
  repCeiling: undefined,
  countBoth: false,
};

export function useExerciseUserSettings(): UseExerciseUserSettingsResult {
  const { units: accountUnits } = useSettings();
  const { gym } = useActiveGym();
  const gymUnit = gym?.weightUnit;
  const [rows, setRows] = useState<ExerciseUserSettings[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const subscription = ExerciseUserSettingsService.settingsQuery()
      .observeWithColumns(SETTINGS_COLUMNS)
      .subscribe({
        next: (next) => {
          setRows(next);
          setIsLoading(false);
        },
        error: (error: Error) => {
          console.error('Error observing exercise settings:', error);
          setIsLoading(false);
        },
      });

    return () => subscription.unsubscribe();
  }, []);

  const weightUnitByExerciseId = useMemo(() => weightUnitOverridesOf(rows), [rows]);
  const countBothExerciseIds = useMemo(() => countBothExerciseIdsOf(rows), [rows]);

  const unitsFor = useCallback(
    (exerciseId: string | undefined) =>
      resolveWeightUnits({
        account: accountUnits,
        gym: gymUnit,
        exercise: exerciseId ? weightUnitByExerciseId.get(exerciseId) : undefined,
      }),
    [accountUnits, gymUnit, weightUnitByExerciseId]
  );

  return useMemo(() => {
    const byExercise = new Map<string, ExerciseSettingsView>();
    for (const row of rows) {
      const weightUnit = isWeightUnitOverride(row.weightUnit) ? row.weightUnit : undefined;
      byExercise.set(row.exerciseId, {
        weightUnit,
        note: row.note ?? undefined,
        repCeiling: storedRepCeiling(row.repCeiling),
        countBoth: row.countBoth === true,
      });
    }

    return {
      get: (exerciseId: string | undefined) =>
        (exerciseId ? byExercise.get(exerciseId) : undefined) ?? NO_SETTINGS,
      weightUnitByExerciseId,
      countBothExerciseIds,
      unitsFor,
      isLoading,
    };
  }, [rows, weightUnitByExerciseId, countBothExerciseIds, unitsFor, isLoading]);
}
