import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { type ActivityUsageEntry, rankActivityUsage } from '@/utils/activityCatalogue';
import { workoutDurationMs } from '@/utils/workoutDuration';

export class ActivityUsageService {
  static async listMostUsed(limit = 4): Promise<ActivityUsageEntry[]> {
    const logs = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('type', 'cardio'),
        Q.where('activity', Q.notEq(null)),
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('completed_at', Q.desc)
      )
      .fetch();

    return rankActivityUsage(
      logs.map((log) => ({
        activity: log.activity,
        workoutName: log.workoutName,
        durationS: workoutDurationMs(log) / 1000,
        distanceM: log.distanceM,
        effort: log.effort,
        completedAt: log.completedAt ?? log.startedAt ?? 0,
      })),
      limit
    );
  }
}
