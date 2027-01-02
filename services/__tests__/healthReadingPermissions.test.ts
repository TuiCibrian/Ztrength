import * as fs from 'fs';
import * as path from 'path';

import { SETTINGS } from '@/constants/settingDefinitions';
import { GLUCOSE_UNITS, parseGlucoseUnit } from '@/constants/settings';
import { HEALTH_READING_KINDS } from '@/database/v13Schema';
import {
  HEALTH_READING_PERMISSIONS,
  HEALTH_READING_RECORD_TYPES,
} from '@/services/healthReadingPermissions';
import { REQUIRED_HEALTH_PERMISSIONS } from '@/services/healthPermissionsShared';

const ROOT = path.resolve(__dirname, '..', '..');

const MANIFEST_NAMES = [
  'android.permission.health.READ_BLOOD_PRESSURE',
  'android.permission.health.READ_BLOOD_GLUCOSE',
  'android.permission.health.READ_RESTING_HEART_RATE',
];

describe('health reading permissions and defaults', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
  const appJsonPermissions: string[] = appJson.expo.android.permissions;
  const manifest = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );

  it.each(MANIFEST_NAMES)('%s is declared in both app.json and AndroidManifest.xml', (name) => {
    expect(appJsonPermissions).toContain(name);
    expect(manifest).toContain(`<uses-permission android:name="${name}"/>`);
  });

  it('keeps health reading permissions out of the main connect permission list', () => {
    expect(HEALTH_READING_RECORD_TYPES).toEqual({
      blood_pressure: 'BloodPressure',
      glucose: 'BloodGlucose',
      resting_pulse: 'RestingHeartRate',
    });
    expect(HEALTH_READING_PERMISSIONS).toEqual({
      blood_pressure: [{ accessType: 'read', recordType: 'BloodPressure' }],
      glucose: [{ accessType: 'read', recordType: 'BloodGlucose' }],
      resting_pulse: [{ accessType: 'read', recordType: 'RestingHeartRate' }],
    });
    for (const kind of HEALTH_READING_KINDS) {
      for (const permission of HEALTH_READING_PERMISSIONS[kind]) {
        expect(permission.accessType).toBe('read');
        expect(REQUIRED_HEALTH_PERMISSIONS).not.toContainEqual(permission);
      }
    }
  });

  it('turns every Health Connect read off by default and defaults glucose to mg/dl', () => {
    expect(SETTINGS.readHealthBloodPressure.defaultValue).toBe(false);
    expect(SETTINGS.readHealthGlucose.defaultValue).toBe(false);
    expect(SETTINGS.readHealthRestingPulse.defaultValue).toBe(false);
    expect(SETTINGS.glucoseUnit.defaultValue).toBe('mgdl');
    expect(GLUCOSE_UNITS).toEqual(['mgdl', 'mmoll']);
    expect(parseGlucoseUnit('mmoll')).toBe('mmoll');
    expect(parseGlucoseUnit('other')).toBe('mgdl');
    expect(SETTINGS.glucoseUnit.parse('')).toBe('mgdl');
  });

  it('keeps working iOS and web stubs with the same exports', async () => {
    const ios = require('@/services/healthReadings.ios');
    const web = require('@/services/healthReadings.web');

    for (const stub of [ios, web]) {
      expect(typeof stub.isHealthReadingSupported).toBe('function');
      expect(typeof stub.requestHealthReadingPermission).toBe('function');
      expect(typeof stub.readHealthReadings).toBe('function');
      expect(stub.isHealthReadingSupported()).toBe(false);
      await expect(stub.requestHealthReadingPermission('glucose')).resolves.toBe(false);
      await expect(
        stub.readHealthReadings('blood_pressure', { startTime: 1, endTime: 2 })
      ).resolves.toEqual([]);
    }
  });
});
