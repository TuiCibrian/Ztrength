import { createListeners } from '@/utils/createListeners';

export type WidgetWorkoutStartRequest = {
  templateId: string;
  planId?: string;
};

let pending: WidgetWorkoutStartRequest | null = null;
const listeners = createListeners();

const MAX_ID_LENGTH = 128;

export function normalizeWidgetWorkoutStart(
  templateId: unknown,
  planId?: unknown
): WidgetWorkoutStartRequest | null {
  if (typeof templateId !== 'string') {
    return null;
  }

  const cleanTemplateId = templateId.trim();
  if (!cleanTemplateId || cleanTemplateId.length > MAX_ID_LENGTH) {
    return null;
  }

  if (planId !== undefined && planId !== null && typeof planId !== 'string') {
    return null;
  }

  const cleanPlanId = typeof planId === 'string' ? planId.trim() : '';
  if (cleanPlanId.length > MAX_ID_LENGTH) {
    return null;
  }

  return cleanPlanId
    ? { templateId: cleanTemplateId, planId: cleanPlanId }
    : { templateId: cleanTemplateId };
}

export function workoutWidgetsMayShow(lockScopes: readonly string[]): boolean {
  return !lockScopes.includes('app') && !lockScopes.includes('workout');
}

export function setPendingWidgetWorkoutStart(request: WidgetWorkoutStartRequest): void {
  pending = request;
  listeners.notify();
}

export function peekPendingWidgetWorkoutStart(): WidgetWorkoutStartRequest | null {
  return pending;
}

export function takePendingWidgetWorkoutStart(): WidgetWorkoutStartRequest | null {
  const request = pending;
  pending = null;
  return request;
}

export function hasPendingWidgetWorkoutStart(): boolean {
  return pending !== null;
}

export function subscribePendingWidgetWorkoutStart(listener: () => void): () => void {
  return listeners.subscribe(listener);
}

export function clearPendingWidgetWorkoutStart(): void {
  pending = null;
}
