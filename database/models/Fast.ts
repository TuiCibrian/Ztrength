import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

export default class Fast extends Model {
  static table = 'fasts';

  @field('plan_id') declare planId: string;
  @field('target_minutes') declare targetMinutes: number;
  @field('started_at') declare startedAt: number;
  @field('ended_at') endedAt?: number;
  @field('timezone') declare timezone: string;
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
