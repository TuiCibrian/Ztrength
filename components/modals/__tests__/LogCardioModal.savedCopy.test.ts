import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const EXPECTED: Record<string, string> = {
  'de-de': 'Aktivität gespeichert: {{name}}',
  'en-us': 'Activity saved: {{name}}',
  'es-es': 'Actividad guardada: {{name}}',
  'fr-fr': 'Activité enregistrée : {{name}}',
  'it-it': 'Attività registrata: {{name}}',
  'nl-nl': 'Activiteit opgeslagen: {{name}}',
  'pl-pl': 'Zapisano aktywność: {{name}}',
  'pt-br': 'Atividade registrada: {{name}}',
  'ru-ru': 'Активность сохранена: {{name}}',
  'tr-tr': 'Etkinlik kaydedildi: {{name}}',
};

const localesDir = join(__dirname, '..', '..', '..', 'lang', 'locales');

describe('LogCardioModal saved copy', () => {
  it('does not agree in gender with the activity name in any registered locale', () => {
    const locales = readdirSync(localesDir, { withFileTypes: true })
      .filter(
        (entry) => entry.isDirectory() && existsSync(join(localesDir, entry.name, 'cardio.json'))
      )
      .map((entry) => entry.name)
      .sort();

    expect(locales).toEqual(Object.keys(EXPECTED).sort());

    for (const locale of locales) {
      const copy = JSON.parse(readFileSync(join(localesDir, locale, 'cardio.json'), 'utf8')) as {
        cardio: { saved: string };
      };
      expect(copy.cardio.saved).toBe(EXPECTED[locale]);
    }
  });
});
