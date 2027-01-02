import { database } from '@/database/database-instance';

const WATER_DATA_TABLES = [
  'water_logs',
  'water_containers',
  'workout_logs',
  'user_metrics',
  'settings',
];

export function subscribeToWaterDataChanges(listener: () => void): () => void {
  const subscription = database.withChangesForTables(WATER_DATA_TABLES).subscribe(listener);
  return () => subscription.unsubscribe();
}
