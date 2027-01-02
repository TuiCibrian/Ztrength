import fs from 'node:fs';
import path from 'node:path';

const LOCALES_DIR = path.join(__dirname, '..', 'locales');
const URL_PATTERN = /https?:\/\/\S+/gi;
const QUERY_PARAMETER_PATTERN = /\?[a-z][a-z0-9_]*=[^\s)"']*/gi;
const LATIN1_MOJIBAKE = /[ÃÂÄÅâÐÑï][\u0080-\u00BF]/u;
const WORD_OF_QUESTION_MARKS = /(?:^|\s)(\?+)(?=[\s.,;:!?)\]»]|$)/gu;
const FRENCH_QUESTION_FOLLOWING = /^\s*(?:$|[\p{Lu}(«»])/u;

const ALLOWED_QUESTION_MARKS: Record<
  string,
  { reason: string; sanitize: (value: string) => string }
> = {
  'settings.advancedSettings.intuitiveEatingModeSubtitle': {
    reason: 'the ?? stands for hidden tracked amounts on purpose',
    sanitize: (value) => value.replaceAll(' ?? ', ' '),
  },
  'website.privacy.sections.analytics.content7': {
    reason: 'the ?utm_source query parameter is an example campaign tag',
    sanitize: (value) => value.replace(QUERY_PARAMETER_PATTERN, ''),
  },
};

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

function localeFiles(): string[] {
  return fs
    .readdirSync(LOCALES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) =>
      fs
        .readdirSync(path.join(LOCALES_DIR, entry.name))
        .filter((fileName) => fileName.endsWith('.json'))
        .sort()
        .map((fileName) => path.join(LOCALES_DIR, entry.name, fileName))
    );
}

function textForChecks(key: string, raw: string): string {
  const value = raw.replace(URL_PATTERN, '');
  return ALLOWED_QUESTION_MARKS[key]?.sanitize(value) ?? value;
}

function findIssues(locale: string, key: string, raw: string): string[] {
  const issues: string[] = [];
  if (raw.includes('\uFFFD')) {
    issues.push('replacement character');
  }
  if (LATIN1_MOJIBAKE.test(raw)) {
    issues.push('UTF-8 read as Latin-1');
  }

  const value = textForChecks(key, raw);
  if (value.includes('??')) {
    issues.push('double question mark');
  }
  if (/\?\p{L}/u.test(value)) {
    issues.push('question mark before or between letters');
  }

  for (const match of value.matchAll(WORD_OF_QUESTION_MARKS)) {
    const token = match[1];
    const start = (match.index ?? 0) + match[0].length - token.length;
    const after = value.slice(start + token.length);
    const isFrenchQuestion =
      locale === 'fr-fr' && token === '?' && start > 0 && FRENCH_QUESTION_FOLLOWING.test(after);
    if (!isFrenchQuestion) {
      issues.push('word made of question marks');
      break;
    }
  }

  return issues;
}

describe('locale text integrity', () => {
  it('has no destroyed accented or Cyrillic text in any locale value', () => {
    const offenders: string[] = [];

    for (const file of localeFiles()) {
      const locale = path.basename(path.dirname(file));
      const fileName = path.basename(file);
      for (const [key, value] of flattenStrings(JSON.parse(fs.readFileSync(file, 'utf8')))) {
        const issues = findIssues(locale, key, value);
        if (issues.length > 0) {
          offenders.push(
            `${locale}/${fileName}:${key}: ${issues.join(', ')} (${JSON.stringify(value)})`
          );
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it('gives the fasting day count strings every plural form in every locale', () => {
    const locales = fs
      .readdirSync(LOCALES_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    for (const locale of locales) {
      const food = JSON.parse(
        fs.readFileSync(path.join(LOCALES_DIR, locale, 'food.json'), 'utf8')
      ) as {
        food: { fasting: { plans: Record<string, string>; start: Record<string, string> } };
      };
      for (const [group, base] of [
        [food.food.fasting.plans, 'streakDays'],
        [food.food.fasting.start, 'weeklyDaysHint'],
      ] as const) {
        for (const suffix of ['_one', '_few', '_many', '_other']) {
          expect(typeof group[`${base}${suffix}`]).toBe('string');
        }
      }
    }
  });

  it('uses the 2-4 plural in Russian and Polish for days', () => {
    for (const [locale, few] of [
      ['ru-ru', '{{count}} дня'],
      ['pl-pl', '{{count}} dni'],
    ] as const) {
      const food = JSON.parse(
        fs.readFileSync(path.join(LOCALES_DIR, locale, 'food.json'), 'utf8')
      ) as { food: { fasting: { plans: Record<string, string>; start: Record<string, string> } } };
      expect(food.food.fasting.plans.streakDays_few).toBe(few);
      expect(food.food.fasting.start.weeklyDaysHint_few).toContain(few);
    }
  });

  it('allows the documented legitimate question marks only by key', () => {
    expect(Object.keys(ALLOWED_QUESTION_MARKS).sort()).toEqual([
      'settings.advancedSettings.intuitiveEatingModeSubtitle',
      'website.privacy.sections.analytics.content7',
    ]);
    for (const allowed of Object.values(ALLOWED_QUESTION_MARKS)) {
      expect(allowed.reason.length).toBeGreaterThan(0);
    }

    expect(
      findIssues(
        'de-de',
        'settings.advancedSettings.intuitiveEatingModeSubtitle',
        'und stattdessen ?? statt genauer Werte zeigen'
      )
    ).toEqual([]);
    expect(
      findIssues(
        'es-es',
        'website.privacy.sections.analytics.content7',
        'etiquetas de campaña (por ejemplo ?utm_source=reddit), el sitio las guarda'
      )
    ).toEqual([]);
    expect(
      findIssues(
        'fr-fr',
        'recipe.detail.addOrReplaceQuestion',
        'ce que cette recette ajoute déjà ?'
      )
    ).toEqual([]);
    expect(
      findIssues('fr-fr', 'food.recipe.detail.addToShoppingList', 'Ajouter ? la liste de courses')
    ).not.toEqual([]);
    expect(findIssues('de-de', 'food.foodDetails.rating.inFavour', 'Daf?r')).not.toEqual([]);
    expect(findIssues('es-es', 'food.foodDetails.rating.title', 'Valoraci?n')).not.toEqual([]);
    expect(findIssues('fr-fr', 'food.foodDetails.rating.title', '?valuation')).not.toEqual([]);
    expect(findIssues('ru-ru', 'food.recipe.detail.title', '?????? ?????')).not.toEqual([]);
    expect(findIssues('pt-br', 'food.foodDetails.rating.title', 'Avalia??o')).not.toEqual([]);
    expect(findIssues('de-de', 'some.key', 'Gr\u00c3\u00bc\u00c3\u00dfe')).not.toEqual([]);
    expect(findIssues('de-de', 'some.key', 'Kaputt\uFFFD')).not.toEqual([]);
    expect(findIssues('ru-ru', 'some.key', '? ???? ? ???????')).not.toEqual([]);
  });
});
