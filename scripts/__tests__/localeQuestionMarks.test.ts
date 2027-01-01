import fs from 'node:fs';
import path from 'node:path';

const LOCALES_DIR = path.join(__dirname, '..', '..', 'lang', 'locales');
const FEATURE_FILES = [
  'exercises.json',
  'notifications.json',
  'routineEditor.json',
  'workoutSession.json',
  'workoutSettings.json',
];
const QUERY_PARAMETER_EXAMPLE = '?utm_source=reddit';
const QUERY_PARAMETER_PATTERN = /\?[a-z][a-z0-9_]*=[^\s)"']*/gi;
const HIDDEN_VALUE_KEY = 'settings.advancedSettings.intuitiveEatingModeSubtitle';

function flattenStrings(value: unknown, prefix = ''): [string, string][] {
  if (typeof value === 'string') {
    return [[prefix, value]];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenStrings(child, prefix ? `${prefix}.${key}` : key)
  );
}

function readLocaleFile(locale: string, fileName: string): [string, string][] {
  const filePath = path.join(LOCALES_DIR, locale, fileName);
  return flattenStrings(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

function questionMarkIssues(locale: string, key: string, raw: string): string[] {
  let value = raw.replace(QUERY_PARAMETER_PATTERN, '');
  if (key === HIDDEN_VALUE_KEY) {
    value = value.replaceAll(' ?? ', ' ');
  }
  const issues = new Set<string>();
  if (value.includes('??')) {
    issues.add('repeated question mark');
  }
  if (value.startsWith('?')) {
    issues.add('question mark at start');
  }
  if (/\?[\p{L}\p{N}]/u.test(value)) {
    issues.add('question mark inside a word');
  }
  if (locale !== 'fr-fr' && /\s\?/u.test(value)) {
    issues.add('space before question mark');
  }
  if (/\?\s+\p{Ll}/u.test(value)) {
    issues.add('question mark before lowercase word');
  }
  return [...issues];
}

function localeNames(): string[] {
  return fs
    .readdirSync(LOCALES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

describe('locale question marks', () => {
  it('rejects literal question marks that replace letters in any locale value', () => {
    const offenders: string[] = [];

    for (const locale of localeNames()) {
      const directory = path.join(LOCALES_DIR, locale);
      const files = fs
        .readdirSync(directory)
        .filter((fileName) => fileName.endsWith('.json'))
        .sort();

      for (const fileName of files) {
        for (const [key, value] of readLocaleFile(locale, fileName)) {
          const issues = questionMarkIssues(locale, key, value);
          if (issues.length > 0) {
            offenders.push(
              `${locale}/${fileName}:${key}: ${issues.join(', ')} (${JSON.stringify(value)})`
            );
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('keeps question marks in the workout feature files aligned with English', () => {
    const offenders: string[] = [];

    for (const fileName of FEATURE_FILES) {
      const english = new Map(readLocaleFile('en-us', fileName));
      for (const locale of localeNames()) {
        if (locale === 'en-us') {
          continue;
        }
        for (const [key, value] of readLocaleFile(locale, fileName)) {
          const source = english.get(key);
          if (source !== undefined && value.includes('?') !== source.includes('?')) {
            offenders.push(`${locale}/${fileName}:${key} (${JSON.stringify(value)})`);
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('permits legitimate question punctuation while flagging replacement corruption', () => {
    expect(questionMarkIssues('es-es', 'trainingFlow.removeSetTitle', '¿Quitar serie?')).toEqual(
      []
    );
    expect(
      questionMarkIssues('fr-fr', 'trainingFlow.removeSetTitle', 'Retirer la série ?')
    ).toEqual([]);
    expect(questionMarkIssues('de-de', 'trainingFlow.removeSetTitle', 'Satz entfernen?')).toEqual(
      []
    );
    expect(
      questionMarkIssues(
        'en-us',
        'website.privacy.sections.analytics.content7',
        QUERY_PARAMETER_EXAMPLE
      )
    ).toEqual([]);
    expect(questionMarkIssues('de-de', HIDDEN_VALUE_KEY, 'zeigt ?? statt genauer Werte')).toEqual(
      []
    );

    expect(questionMarkIssues('es-es', 'workoutSession.record.title', 'R?cord: {{value}}')).toEqual(
      ['question mark inside a word']
    );
    expect(questionMarkIssues('es-es', 'trainingFlow.removeSetTitle', '?Quitar serie?')).toEqual([
      'question mark at start',
      'question mark inside a word',
    ]);
    expect(questionMarkIssues('ru-ru', 'workoutSession.record.cup', '??????')).toEqual([
      'repeated question mark',
      'question mark at start',
    ]);
    expect(questionMarkIssues('fr-fr', 'trainingFlow.removeSetMessage', 'not? seront')).toEqual([
      'question mark before lowercase word',
    ]);
  });
});
