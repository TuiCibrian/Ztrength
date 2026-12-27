const mockApplication = { applicationId: 'com.werules.logger' };
jest.mock('expo-application', () => ({
  get applicationId() {
    return mockApplication.applicationId;
  },
}));

import { formatAppHelp } from '@/utils/coachContext/formatAppHelp';
import { isMusclogGatewayAvailable } from '@/utils/musclogGatewayAvailability';
import { isPersonalBuild } from '@/utils/personalBuild';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import {
  isSupporterSellingEnabled,
  isSupporterStoreAvailable,
} from '@/utils/supporter/supporterAvailability';

const OFFERS = [
  isPremiumUiEnabled,
  isSupporterSellingEnabled,
  isSupporterStoreAvailable,
  isMusclogGatewayAvailable,
];

describe('the personal build', () => {
  it('offers none of the services Musclog sells or runs', () => {
    mockApplication.applicationId = 'com.ztrength.app';

    expect(isPersonalBuild()).toBe(true);
    expect(OFFERS.map((offered) => offered())).toEqual([false, false, false, false]);
  });

  it('leaves the published app as it was', () => {
    mockApplication.applicationId = 'com.werules.logger';

    expect(isPersonalBuild()).toBe(false);
    expect(isMusclogGatewayAvailable()).toBe(true);
  });

  it('names the app in help text and leaves the paid plan its own name', () => {
    const { long } = formatAppHelp([{ id: 'a', text: 'Musclog works without Musclog Iron.' }], 1);

    expect(long).toContain('Ztrength works without Musclog Iron.');
  });
});
