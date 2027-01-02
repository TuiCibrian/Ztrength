import { parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { recipeRules } from '@/utils/recipeMeta';

export type RecipeStepFormValue = {
  localId: string;
  id?: string;
  text: string;
  timerMinutes: string;
};

export type ParsedRecipeNumber = { value: number | null; valid: boolean };

export function moveRecipeStep<T>(steps: readonly T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (index < 0 || index >= steps.length || target < 0 || target >= steps.length) {
    return [...steps];
  }

  const next = [...steps];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);

  return next;
}

export function parseRecipeMinutesText(
  text: string,
  decimalSeparator: ',' | '.'
): ParsedRecipeNumber {
  const trimmed = text.trim();
  if (!trimmed) {
    return { value: null, valid: true };
  }

  const parsed = parseStrictLocalizedNumber(trimmed, decimalSeparator);
  if (
    parsed === null ||
    !Number.isInteger(parsed) ||
    parsed < recipeRules.minTotalMinutes ||
    parsed > recipeRules.maxTotalMinutes
  ) {
    return { value: null, valid: false };
  }

  return { value: parsed, valid: true };
}

export function parseStepTimerText(text: string, decimalSeparator: ',' | '.'): ParsedRecipeNumber {
  const trimmed = text.trim();
  if (!trimmed) {
    return { value: null, valid: true };
  }

  const minutes = parseStrictLocalizedNumber(trimmed, decimalSeparator);
  if (minutes === null || minutes <= 0) {
    return { value: null, valid: false };
  }

  const seconds = Math.round(minutes * 60);
  if (seconds < 1 || seconds > recipeRules.maxTimerSeconds) {
    return { value: null, valid: false };
  }

  return { value: seconds, valid: true };
}

export function recipeStepTimerInput(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }

  const minutes = seconds / 60;
  if (Number.isInteger(minutes)) {
    return String(minutes);
  }

  return String(Math.round(minutes * 100) / 100);
}
