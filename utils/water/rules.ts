import { nutritionRules } from '@/utils/rules/nutrition';

export const waterRules = nutritionRules.water;

export const CONTAINER_DRAWINGS = ['glass', 'bottle', 'flask'] as const;
export type ContainerDrawing = (typeof CONTAINER_DRAWINGS)[number];
export type BuiltInContainerKey = ContainerDrawing;

export const BUILT_IN_CONTAINER_IDS: Record<BuiltInContainerKey, string> = {
  glass: 'builtin-glass',
  bottle: 'builtin-bottle',
  flask: 'builtin-flask',
};

export function isContainerDrawing(value: unknown): value is ContainerDrawing {
  return typeof value === 'string' && (CONTAINER_DRAWINGS as readonly string[]).includes(value);
}

export function builtInContainerId(key: BuiltInContainerKey): string {
  return BUILT_IN_CONTAINER_IDS[key];
}

export function builtInKeyFromContainerId(id: string): BuiltInContainerKey | null {
  return CONTAINER_DRAWINGS.find((key) => BUILT_IN_CONTAINER_IDS[key] === id) ?? null;
}
