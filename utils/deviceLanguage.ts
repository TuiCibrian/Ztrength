const baseLanguage = (tag: string) => tag.split('-')[0].toLowerCase();

export function pickDeviceLanguage<Language extends string>(
  locales: readonly { languageTag: string }[],
  available: readonly Language[],
  fallback: Language
): Language {
  for (const { languageTag } of locales) {
    const match =
      available.find((language) => language === languageTag) ??
      available.find((language) => baseLanguage(language) === baseLanguage(languageTag));
    if (match) {
      return match;
    }
  }

  return fallback;
}
