import { Platform } from 'react-native';

import { isProduction } from '@/utils/app';
import { isPersonalBuild } from '@/utils/personalBuild';

export function isMusclogGatewayAvailable(): boolean {
  return !isPersonalBuild() && (Platform.OS !== 'web' || !isProduction());
}

export function effectiveUseMusclogGateway(enabled: boolean): boolean {
  return enabled && isMusclogGatewayAvailable();
}
