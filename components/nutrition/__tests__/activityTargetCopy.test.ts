import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const EXPECTED_NEUTRAL: Record<
  string,
  { activitySuffixDay: string; noActivityDay: string; titleDay: string; totalDay: string }
> = {
  'de-de': {
    activitySuffixDay: 'für deine Aktivität',
    noActivityDay: 'Keine Aktivität',
    titleDay: 'Dein Ziel',
    totalDay: 'Tagesziel',
  },
  'en-us': {
    activitySuffixDay: 'from your activity',
    noActivityDay: 'No activity',
    titleDay: 'Your target',
    totalDay: "Day's target",
  },
  'es-es': {
    activitySuffixDay: 'por tu actividad',
    noActivityDay: 'Sin actividad',
    titleDay: 'Tu objetivo',
    totalDay: 'Objetivo del día',
  },
  'fr-fr': {
    activitySuffixDay: 'pour ton activité',
    noActivityDay: 'Aucune activité',
    titleDay: 'Ton objectif',
    totalDay: 'Objectif de la journée',
  },
  'it-it': {
    activitySuffixDay: 'per la tua attività',
    noActivityDay: 'Nessuna attività',
    titleDay: 'Il tuo obiettivo',
    totalDay: 'Obiettivo del giorno',
  },
  'nl-nl': {
    activitySuffixDay: 'voor je activiteit',
    noActivityDay: 'Geen activiteit',
    titleDay: 'Je doel',
    totalDay: 'Doel van de dag',
  },
  'pl-pl': {
    activitySuffixDay: 'za Twoją aktywność',
    noActivityDay: 'Brak aktywności',
    titleDay: 'Twój cel',
    totalDay: 'Cel dnia',
  },
  'pt-br': {
    activitySuffixDay: 'pela sua atividade',
    noActivityDay: 'Sem atividade',
    titleDay: 'Sua meta',
    totalDay: 'Meta do dia',
  },
  'ru-ru': {
    activitySuffixDay: 'за вашу активность',
    noActivityDay: 'Нет активности',
    titleDay: 'Ваша цель',
    totalDay: 'Цель дня',
  },
  'tr-tr': {
    activitySuffixDay: 'aktiviten için',
    noActivityDay: 'Aktivite yok',
    titleDay: 'Hedefin',
    totalDay: 'Günün hedefi',
  },
};

const localesDir = join(__dirname, '..', '..', '..', 'lang', 'locales');

describe('activity target neutral day copy', () => {
  it('has neutral day wording in every registered locale', () => {
    const locales = readdirSync(localesDir, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() && existsSync(join(localesDir, entry.name, 'dailySummaryCard.json'))
      )
      .map((entry) => entry.name)
      .sort();

    expect(locales).toEqual(Object.keys(EXPECTED_NEUTRAL).sort());

    for (const locale of locales) {
      const copy = JSON.parse(
        readFileSync(join(localesDir, locale, 'dailySummaryCard.json'), 'utf8')
      ) as {
        activityTarget: {
          titleDay?: string;
          rows: { totalDay?: string };
          line: { activitySuffixDay?: string; noActivityDay?: string };
        };
      };
      expect(copy.activityTarget.line.activitySuffixDay).toBe(
        EXPECTED_NEUTRAL[locale].activitySuffixDay
      );
      expect(copy.activityTarget.line.noActivityDay).toBe(EXPECTED_NEUTRAL[locale].noActivityDay);
      expect(copy.activityTarget.titleDay).toBe(EXPECTED_NEUTRAL[locale].titleDay);
      expect(copy.activityTarget.rows.totalDay).toBe(EXPECTED_NEUTRAL[locale].totalDay);
    }
  });
});
