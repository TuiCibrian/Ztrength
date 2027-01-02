import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

export type HealthActivityDecisionType = 'added' | 'dismissed';

export default class HealthActivityDecision extends Model {
  static table = 'health_activity_decisions';

  @field('source_record_id') declare sourceRecordId: string;
  @field('decision') declare decision: HealthActivityDecisionType;
  @field('workout_id') workoutId?: string;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((record) => {
      record.deletedAt = now;
      record.updatedAt = now;
    });
  }
}
