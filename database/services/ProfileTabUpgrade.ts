import { SettingsService } from '@/database/services/SettingsService';

export class ProfileTabUpgrade {
  static async run(): Promise<boolean> {
    const slots = await Promise.all([
      SettingsService.getNavSlot(1),
      SettingsService.getNavSlot(2),
      SettingsService.getNavSlot(3),
    ]);

    if (slots[2] !== 'coach' || slots.includes('profile')) {
      return false;
    }

    await SettingsService.setNavSlot(3, 'profile');

    return true;
  }
}
