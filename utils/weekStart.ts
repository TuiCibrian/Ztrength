import type { WeekStart } from '@/utils/trainingProfile';

export const WEEK_START_VALUES: readonly WeekStart[] = [0, 1, 2, 3, 4, 5, 6];

export function isWeekStart(value: unknown): value is WeekStart {
  return typeof value === 'number' && WEEK_START_VALUES.includes(value as WeekStart);
}

export function parseWeekStartPreference(raw: string): WeekStart | null {
  if (raw.trim() === '') {
    return null;
  }

  const value = Number(raw);
  return isWeekStart(value) ? value : null;
}

export function serializeWeekStartPreference(value: WeekStart | null): string {
  if (value === null) {
    return '';
  }

  if (!isWeekStart(value)) {
    throw new Error('Invalid week start');
  }

  return String(value);
}

const SUNDAY_START_LANGUAGES = new Set(['en-us', 'pt-br']);

export function defaultWeekStartForLanguage(language: string | null | undefined): WeekStart {
  const normalized = (language ?? '').trim().toLowerCase().replace('_', '-');
  return SUNDAY_START_LANGUAGES.has(normalized) ? 0 : 1;
}

export function resolveWeekStart(
  preference: WeekStart | null | undefined,
  language: string | null | undefined
): WeekStart {
  return preference ?? defaultWeekStartForLanguage(language);
}
