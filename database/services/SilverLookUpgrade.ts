import { SETTINGS } from '@/constants/settingDefinitions';
import type { ThemeOption } from '@/constants/settings';
import { setAppearance } from '@/database/services/appearanceSettings';
import { SettingsService } from '@/database/services/SettingsService';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { NEW_INSTALL_LOOK } from '@/theme.registry';

const FIRST_ZTRENGTH_THEME: ThemeOption = 'kinetic-scope';

export class SilverLookUpgrade {
  static async run(): Promise<boolean> {
    const [theme, plated, background] = await Promise.all([
      SettingsService.getThemePreference(),
      SettingsService.get(SETTINGS.themePlated),
      SettingsService.get(SETTINGS.themeBackground),
    ]);

    if (theme !== FIRST_ZTRENGTH_THEME || plated || background) {
      return false;
    }

    await setAppearance({
      preference: NEW_INSTALL_LOOK.themeId,
      plated: NEW_INSTALL_LOOK.isPlated,
      background: NEW_INSTALL_LOOK.hasBackground,
    });

    await syncAppIconWithTheme(NEW_INSTALL_LOOK.themeId);

    return true;
  }
}
