import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { ContainerDrawing } from '@/utils/water/rules';

export default class WaterLog extends Model {
  static table = 'water_logs';

  @field('amount_ml') declare amountMl: number;
  @field('logged_at') declare loggedAt: number;
  @field('timezone') declare timezone: string;
  @field('container_name') declare containerName: string | null;
  @field('container_drawing') declare containerDrawing: ContainerDrawing | null;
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
