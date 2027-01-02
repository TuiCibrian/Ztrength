import type { HealthReadingKind } from '@/database/v13Schema';

export type HealthReadingRecordType = 'BloodPressure' | 'BloodGlucose' | 'RestingHeartRate';

export type HealthReadingPermission = {
  accessType: 'read';
  recordType: HealthReadingRecordType;
};

export const HEALTH_READING_RECORD_TYPES: Record<HealthReadingKind, HealthReadingRecordType> = {
  blood_pressure: 'BloodPressure',
  glucose: 'BloodGlucose',
  resting_pulse: 'RestingHeartRate',
};

export const HEALTH_READING_PERMISSIONS: Record<
  HealthReadingKind,
  readonly HealthReadingPermission[]
> = {
  blood_pressure: [{ accessType: 'read', recordType: 'BloodPressure' }],
  glucose: [{ accessType: 'read', recordType: 'BloodGlucose' }],
  resting_pulse: [{ accessType: 'read', recordType: 'RestingHeartRate' }],
};
