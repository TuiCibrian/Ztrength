import * as fs from 'fs';
import * as path from 'path';

import {
  HEALTH_ACTIVITY_READ_PERMISSIONS,
  REQUIRED_HEALTH_PERMISSIONS,
} from '@/services/healthPermissionsShared';

const ROOT = path.resolve(__dirname, '..', '..');

describe('health activity Android permissions', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
  const appJsonPermissions: string[] = appJson.expo.android.permissions;
  const manifest = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );

  it.each(['android.permission.health.READ_EXERCISE', 'android.permission.health.READ_DISTANCE'])(
    '%s is declared in both app.json and AndroidManifest.xml',
    (name) => {
      expect(appJsonPermissions).toContain(name);
      expect(manifest).toContain(`<uses-permission android:name="${name}"/>`);
    }
  );

  it('keeps the new reads out of the main connect permission list', () => {
    expect(HEALTH_ACTIVITY_READ_PERMISSIONS).toEqual([
      { accessType: 'read', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'Distance' },
      { accessType: 'read', recordType: 'TotalCaloriesBurned' },
    ]);
    expect(REQUIRED_HEALTH_PERMISSIONS).not.toContainEqual({
      accessType: 'read',
      recordType: 'ExerciseSession',
    });
    expect(REQUIRED_HEALTH_PERMISSIONS).not.toContainEqual({
      accessType: 'read',
      recordType: 'Distance',
    });
  });

  it('keeps working iOS and web stubs with the same exports', async () => {
    const ios = require('@/services/healthActivities.ios');
    const web = require('@/services/healthActivities.web');

    for (const stub of [ios, web]) {
      expect(typeof stub.requestHealthActivityPermissions).toBe('function');
      expect(typeof stub.readHealthActivities).toBe('function');
      await expect(stub.requestHealthActivityPermissions()).resolves.toBe(true);
      await expect(stub.readHealthActivities({ startTime: 1, endTime: 2 })).resolves.toEqual([]);
    }
  });
});
