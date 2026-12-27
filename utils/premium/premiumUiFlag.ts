import { Platform } from 'react-native';

import { isPersonalBuild } from '@/utils/personalBuild';

export function isPremiumUiEnabledFor(input: {
  platform: string;
  hide: string | undefined;
  dev?: boolean;
}) {
  return (input.platform !== 'web' || input.dev === true) && input.hide !== '1';
}

export function isPremiumUiEnabled(): boolean {
  if (isPersonalBuild()) {
    return false;
  }

  return isPremiumUiEnabledFor({
    platform: Platform.OS,
    hide: process.env.EXPO_PUBLIC_HIDE_PREMIUM_UI,
    dev: __DEV__,
  });
}
