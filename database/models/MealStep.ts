import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

export default class MealStep extends Model {
  static table = 'meal_steps';

  static associations = {
    meals: { type: 'belongs_to' as const, key: 'meal_id' },
  };

  @field('meal_id') declare mealId: string;
  @field('step_order') declare stepOrder: number;
  @field('text') declare text: string;
  @field('timer_seconds') timerSeconds?: number;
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
