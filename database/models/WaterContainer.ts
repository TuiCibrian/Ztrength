import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { ContainerDrawing } from '@/utils/water/rules';

export default class WaterContainer extends Model {
  static table = 'water_containers';

  @field('name') declare name: string | null;
  @field('drawing') declare drawing: ContainerDrawing;
  @field('amount_ml') declare amountMl: number;
  @field('order_index') declare orderIndex: number;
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
