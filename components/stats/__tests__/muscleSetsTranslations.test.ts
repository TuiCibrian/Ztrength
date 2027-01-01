import fs from 'node:fs';
import path from 'node:path';

import i18n, { AVAILABLE_LANGUAGES } from '@/lang/lang';

const LOCALES_DIR = path.join(__dirname, '..', '..', '..', 'lang', 'locales');
const PLURAL_SUFFIX = /_(one|few|many|other)$/;

type JsonObject = Record<string, unknown>;

function flatten(node: unknown, prefix = '', out: JsonObject = {}): JsonObject {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    for (const [key, value] of Object.entries(node)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, out);
    }
    return out;
  }

  out[prefix] = node;
  return out;
}

function localeFile(language: string) {
  const folder = language.toLowerCase();
  const content = fs.readFileSync(path.join(LOCALES_DIR, folder, 'muscleLoad.json'), 'utf8');
  return (JSON.parse(content) as { muscleSets: JsonObject }).muscleSets;
}

function baseKeys(keys: readonly string[]) {
  return [...new Set(keys.map((key) => key.replace(PLURAL_SUFFIX, '')))];
}

function interpolate(template: unknown, options: Record<string, unknown>) {
  return String(template).replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    String(options[name] ?? '')
  );
}

describe('muscleSets translations in the loaded app resources', () => {
  it.each(AVAILABLE_LANGUAGES)('%s loads every muscleSets key through i18n', (language) => {
    const translation = i18n.getResourceBundle(language, 'translation') as
      { muscleSets?: JsonObject } | undefined;
    expect(translation?.muscleSets).toBeDefined();
    expect(flatten(translation?.muscleSets)).toEqual(flatten(localeFile(language)));
  });

  it.each(AVAILABLE_LANGUAGES)('%s translates every muscleSets key at runtime', (language) => {
    const t = i18n.getFixedT(language);
    const translation = i18n.getResourceBundle(language, 'translation') as {
      muscleSets: JsonObject;
    };
    const loaded = flatten(translation.muscleSets);
    const options = {
      count: 2,
      value: '7',
      from: '1',
      to: '4',
      muscle: 'Chest',
    };

    for (const key of baseKeys(Object.keys(loaded))) {
      const fullKey = `muscleSets.${key}`;
      const text = String(t(fullKey, options));
      expect(text).not.toBe('');
      expect(text).not.toBe(fullKey);
      expect(text).not.toMatch(/\{\{/);
      if (key in loaded) {
        expect(text).toBe(interpolate(loaded[key], options));
      }
    }
  });
});
