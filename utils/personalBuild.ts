import * as Application from 'expo-application';

const PERSONAL_APP_ID = 'com.ztrength.app';

export function isPersonalBuild(): boolean {
  return Application.applicationId === PERSONAL_APP_ID;
}
