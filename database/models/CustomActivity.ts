import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { ActivityEffort } from '@/utils/activityEnergy';

export default class CustomActivity extends Model {
  static table = 'custom_activities';

  @field('name') declare name: string;
  @field('drawing') declare drawing: string;
  @field('intensity') declare intensity: ActivityEffort;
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
