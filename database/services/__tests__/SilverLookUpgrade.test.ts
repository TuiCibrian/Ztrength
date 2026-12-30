import { SETTINGS } from '@/constants/settingDefinitions';
import { setAppearance } from '@/database/services/appearanceSettings';
import { SettingsService } from '@/database/services/SettingsService';
import { SilverLookUpgrade } from '@/database/services/SilverLookUpgrade';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), getThemePreference: jest.fn() },
}));
jest.mock('@/database/services/appearanceSettings', () => ({ setAppearance: jest.fn() }));
jest.mock('@/services/themeAppIcon', () => ({ syncAppIconWithTheme: jest.fn() }));

function stored(theme: string, plated: boolean | null, background: boolean | null) {
  jest.mocked(SettingsService.getThemePreference).mockResolvedValue(theme as never);
  jest
    .mocked(SettingsService.get)
    .mockImplementation(
      async (setting) =>
        (setting === (SETTINGS.themePlated as never) ? plated : background) as never
    );
}

describe('SilverLookUpgrade', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    [false, false],
    [null, null],
  ])('moves the first look (plated %s, background %s) to silver', async (plated, background) => {
    stored('kinetic-scope', plated, background);

    expect(await SilverLookUpgrade.run()).toBe(true);
    expect(setAppearance).toHaveBeenCalledWith({
      preference: 'kinetic-silver',
      plated: false,
      background: false,
    });
    expect(syncAppIconWithTheme).toHaveBeenCalledWith('kinetic-silver');
  });

  it.each([
    ['kinetic-scope', true, false],
    ['kinetic-scope', false, true],
    ['kinetic-varia', false, false],
    ['system', null, null],
  ])('leaves a chosen look alone (%s, %s, %s)', async (theme, plated, background) => {
    stored(theme, plated, background);

    expect(await SilverLookUpgrade.run()).toBe(false);
    expect(setAppearance).not.toHaveBeenCalled();
    expect(syncAppIconWithTheme).not.toHaveBeenCalled();
  });
});
