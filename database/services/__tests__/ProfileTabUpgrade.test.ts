import { ProfileTabUpgrade } from '@/database/services/ProfileTabUpgrade';
import { SettingsService } from '@/database/services/SettingsService';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getNavSlot: jest.fn(), setNavSlot: jest.fn() },
}));

describe('ProfileTabUpgrade', () => {
  beforeEach(() => jest.clearAllMocks());

  it('puts Profile where the first install put the coach', async () => {
    const slots = ['workouts', 'food', 'coach'];
    jest
      .mocked(SettingsService.getNavSlot)
      .mockImplementation(async (slot) => slots[slot - 1] as never);

    expect(await ProfileTabUpgrade.run()).toBe(true);
    expect(SettingsService.setNavSlot).toHaveBeenCalledWith(3, 'profile');
  });

  it.each([
    ['workouts', 'food', 'progress'],
    ['workouts', 'profile', 'coach'],
    ['coach', 'food', 'profile'],
  ])('leaves a chosen bar alone (%s, %s, %s)', async (...slots) => {
    jest
      .mocked(SettingsService.getNavSlot)
      .mockImplementation(async (slot) => slots[slot - 1] as never);

    expect(await ProfileTabUpgrade.run()).toBe(false);
    expect(SettingsService.setNavSlot).not.toHaveBeenCalled();
  });
});
