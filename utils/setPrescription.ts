import type { PreviousColumn } from '@/constants/settings';

import {
  type ExerciseTrackingType,
  resolvedTrackingType,
  trackingFields,
} from './exerciseTracking';
import type { SetAdjustment, StartSetAdjustment } from './setAdjustment';

export type PreviousSet = {
  weightKg: number;
  reps: number;
  durationS?: number;
  distanceM?: number;
};

export type SetPrescription = {
  established?: boolean;
  workingSetCount?: number;
  plan: { weightKg: number; reps: number };
  planRepsInReserve?: number;
  droppedSetIds?: string[];
  extra?: boolean;
  failureRir?: boolean;
  warmupButton?: boolean;
  recommendation: { weightKg: number; reps: number };
  explanation?: StartSetAdjustment;
  intraAdjustment?: SetAdjustment;
  previous?: PreviousSet;
  routinePrevious?: PreviousSet;
  override?: 'plan' | 'manual';
};

export function previousFromHistory(
  trackingType: ExerciseTrackingType | string | null | undefined,
  set:
    | {
        weightKg: number;
        reps: number;
        durationS?: number | null;
        distanceM?: number | null;
      }
    | undefined
): PreviousSet | undefined {
  if (!set) {
    return undefined;
  }

  const resolved = resolvedTrackingType(trackingType, set);
  const fields = resolved ? trackingFields(resolved) : ['weight', 'reps'];
  const finite = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value);

  return {
    weightKg: Number.isFinite(set.weightKg) ? set.weightKg : 0,
    reps: Number.isFinite(set.reps) ? set.reps : 0,
    ...(fields.includes('duration') && finite(set.durationS) ? { durationS: set.durationS } : {}),
    ...(fields.includes('distance') && finite(set.distanceM) ? { distanceM: set.distanceM } : {}),
  };
}

export function previousForColumn(
  prescription: Pick<SetPrescription, 'previous' | 'routinePrevious'> | null | undefined,
  column: PreviousColumn
): PreviousSet | undefined {
  if (!prescription) {
    return undefined;
  }

  return column === 'routine' ? prescription.routinePrevious : prescription.previous;
}

export function parseSetPrescription(raw?: string | null): SetPrescription | null {
  if (!raw) {
    return null;
  }

  try {
    const value = JSON.parse(raw) as SetPrescription;
    if (
      ![
        value.plan?.weightKg,
        value.plan?.reps,
        value.recommendation?.weightKg,
        value.recommendation?.reps,
      ].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)
    ) {
      return null;
    }

    if (
      value.workingSetCount !== undefined &&
      (!Number.isInteger(value.workingSetCount) || value.workingSetCount <= 0)
    ) {
      return null;
    }

    if (value.failureRir !== true) {
      delete value.failureRir;
    }

    if (value.warmupButton !== true) {
      delete value.warmupButton;
    }

    return value;
  } catch {
    return null;
  }
}

export function serializeSetPrescription(value: SetPrescription): string {
  return JSON.stringify(value);
}
