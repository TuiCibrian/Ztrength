import { AVAILABLE_LANGUAGES, EN_US } from '@/lang/lang';
import { pickDeviceLanguage } from '@/utils/deviceLanguage';

const pick = (...tags: string[]) =>
  pickDeviceLanguage(
    tags.map((languageTag) => ({ languageTag })),
    AVAILABLE_LANGUAGES,
    EN_US
  );

describe('pickDeviceLanguage', () => {
  it.each([
    ['es-MX', 'es-ES'],
    ['es-419', 'es-ES'],
    ['pt-PT', 'pt-BR'],
    ['de-AT', 'de-DE'],
    ['en-GB', 'en-US'],
    ['fr', 'fr-FR'],
    ['ru-RU', 'ru-RU'],
  ])('reads %s as %s', (device, language) => {
    expect(pick(device)).toBe(language);
  });

  it('follows the order the person set on the phone', () => {
    expect(pick('es-MX', 'en-US')).toBe('es-ES');
    expect(pick('ja-JP', 'es-MX', 'en-US')).toBe('es-ES');
  });

  it('falls back when the phone speaks none of the bundled languages', () => {
    expect(pick('ja-JP')).toBe('en-US');
    expect(pick()).toBe('en-US');
  });
});
