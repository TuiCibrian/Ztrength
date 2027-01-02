import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import type { TrackingContext } from '@/utils/exerciseTracking';
import { type GymSnapshot, isBarLoadedEquipment } from '@/utils/gym';
import { platesPerSide } from '@/utils/plateCalculator';
import type { GuidanceState } from '@/utils/progressionProjection';
import {
  parseProgressionRule,
  parseSessionProgressionState,
  type ProgressionRule,
} from '@/utils/progressionRuleSchema';
import { sameLoad } from '@/utils/sameLoad';
import { parseStartAdjustment, type SetAdjustment } from '@/utils/setAdjustment';
import { parseSetPrescription, type SetPrescription } from '@/utils/setPrescription';
import { shownVolumeKg } from '@/utils/trainingStats/volume';
import {
  isNumberedWorkoutSet,
  isPlannedWorkoutSet,
  isWarmupSet,
  isWorkingSet,
  nextPlannedSetIsDrop,
} from '@/utils/workoutSetCompletion';

export const GUIDANCE_STATE_KEYS = {
  rule: 'progression.states.rule',
  suggested: 'progression.states.suggested',
  holding: 'progression.states.holding',
  learning: 'progression.states.learning',
  attention: 'progression.states.attention',
} as const satisfies Record<GuidanceState, string>;

export const PROGRESSION_METHOD_KEYS = {
  automatic: 'progression.methods.automatic',
  double_progression: 'progression.methods.double_progression',
  linear: 'progression.methods.linear',
  top_set_backoff: 'progression.methods.top_set_backoff',
  percentage: 'progression.methods.percentage',
} as const satisfies Record<ProgressionRule['type'] | 'automatic', string>;

export type SessionSetRowModel = {
  set: EnrichedWorkoutLogSet;
  workingNumber: number | null;
  prescription: SetPrescription | null;
};

export type SessionBlock = {
  logExerciseId: string;
  exerciseId: string;
  rows: SessionSetRowModel[];
  rule: ProgressionRule | null;
  focus: EnrichedWorkoutLogSet;
  doneCount: number;
  workingCount: number;
};

export function buildSessionBlocks(sets: readonly EnrichedWorkoutLogSet[]): SessionBlock[] {
  const byBlock = new Map<string, EnrichedWorkoutLogSet[]>();
  for (const set of [...sets].sort((a, b) => a.setOrder - b.setOrder)) {
    const rows = byBlock.get(set.logExerciseId) ?? [];
    rows.push(set);
    byBlock.set(set.logExerciseId, rows);
  }

  return [...byBlock.entries()].map(([logExerciseId, blockSets]) => {
    let working = 0;
    const rows = blockSets.map((set) => ({
      set,
      workingNumber: isNumberedWorkoutSet(set) ? ++working : null,
      prescription: parseSetPrescription(set.prescriptionJson),
    }));
    return {
      logExerciseId,
      exerciseId: blockSets[0].exerciseId,
      rows,
      rule: parseProgressionRule(blockSets[0].progressionJson),
      focus: blockSets.find((set) => set.completionStatus === 'planned') ?? blockSets.at(-1)!,
      doneCount: blockSets.filter((set) => set.completionStatus !== 'planned').length,
      workingCount: working,
    };
  });
}

export function sessionTotals(
  sets: readonly EnrichedWorkoutLogSet[],
  context: TrackingContext = {}
): {
  workingSets: number;
  volumeKg: number;
} {
  const done = sets.filter(isWorkingSet);
  return {
    workingSets: done.length,
    volumeKg: shownVolumeKg(sets, context),
  };
}

export function noticeRow(block: Pick<SessionBlock, 'rows'>): SessionSetRowModel | undefined {
  return block.rows.find(({ set }) => !isWarmupSet(set)) ?? block.rows[0];
}

export function blockNoticeAdjustment(
  block: Pick<SessionBlock, 'rows'>
): SetAdjustment | undefined {
  const row = noticeRow(block);
  if (!row) {
    return undefined;
  }

  const prescription = row.prescription ?? parseSetPrescription(row.set.prescriptionJson);
  return (
    prescription?.intraAdjustment ??
    prescription?.explanation ??
    parseStartAdjustment(row.set.adjustmentJson) ??
    undefined
  );
}

export function blockRest(block: Pick<SessionBlock, 'rows' | 'focus'>): {
  restTimeAfter: number | undefined;
  editable: boolean;
} {
  const working = block.rows.map((row) => row.set).filter((set) => !isWarmupSet(set));
  const pending = working.find(isPlannedWorkoutSet);
  return {
    restTimeAfter: (pending ?? working.at(-1) ?? block.focus).restTimeAfter,
    editable: pending !== undefined,
  };
}

export function guidanceStateFor(
  block: Pick<SessionBlock, 'rule' | 'rows' | 'focus'>,
  equipment: { equipmentType?: string; gym: GymSnapshot | null }
): GuidanceState {
  const loadRow = noticeRow(block);
  const loadWeight = loadRow?.set.weight ?? block.focus.weight;
  if (equipment.gym && isBarLoadedEquipment(equipment.equipmentType) && loadWeight > 0) {
    const load = platesPerSide(loadWeight, equipment.gym);
    if (load.belowBar || load.remainderKg > 0.05) {
      return 'attention';
    }
  }

  if (block.rule) {
    if (
      block.rule.type === 'percentage' &&
      !parseSessionProgressionState(block.focus.progressionJson)
    ) {
      return 'learning';
    }

    return 'rule';
  }

  if (!block.rows.some((row) => row.prescription?.previous)) {
    return 'learning';
  }

  return block.rows.some(({ prescription }) => prescription && recommendsChange(prescription))
    ? 'suggested'
    : 'holding';
}

const recommendsChange = ({ plan, recommendation }: SetPrescription): boolean =>
  !sameLoad(plan.weightKg, recommendation.weightKg) || plan.reps !== recommendation.reps;

export function workTimerRestSuppressed(
  sets: readonly EnrichedWorkoutLogSet[],
  block: Pick<SessionBlock, 'focus'> | undefined,
  timedSetId?: string | null
): boolean {
  const timedSet = timedSetId ? sets.find((set) => set.id === timedSetId) : undefined;
  const anchor = timedSet ?? block?.focus;
  return anchor ? nextPlannedSetIsDrop(sets, anchor) : false;
}

export function canRevertStartAdjustment(block: SessionBlock): boolean {
  return block.rows.some(({ set, prescription }) => {
    const parsed = prescription ?? parseSetPrescription(set.prescriptionJson);
    if (parsed?.droppedSetIds?.length) {
      return true;
    }

    if (parseStartAdjustment(set.adjustmentJson)) {
      return true;
    }

    return parsed?.planRepsInReserve != null;
  });
}
