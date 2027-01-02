import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import CustomActivity from '@/database/models/CustomActivity';
import {
  type ActivityEffort,
  activityRules,
  isActivityDrawing,
  isActivityEffort,
} from '@/utils/activityEnergy';
import { truncateCodePoints } from '@/utils/truncateCodePoints';

export type CreateCustomActivityInput = {
  name: string;
  drawing: string;
  intensity: ActivityEffort;
};

export type UpdateCustomActivityInput = {
  name?: string;
  drawing?: string;
  intensity?: ActivityEffort;
};

function normalizeName(value: string): string {
  const name = truncateCodePoints(value.trim(), activityRules.custom.nameMaxLength);
  if (!name) {
    throw new Error('A custom activity needs a name');
  }

  return name;
}

function assertDrawing(value: unknown): string {
  if (!isActivityDrawing(value)) {
    throw new Error('Invalid activity drawing');
  }

  return value;
}

function assertIntensity(value: unknown): ActivityEffort {
  if (!isActivityEffort(value)) {
    throw new Error('Invalid activity intensity');
  }

  return value;
}

export class CustomActivityService {
  static async list(): Promise<CustomActivity[]> {
    return database
      .get<CustomActivity>('custom_activities')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.asc),
        Q.sortBy('name', Q.asc)
      )
      .fetch();
  }

  static async getPaginated(limit: number, offset: number): Promise<CustomActivity[]> {
    const query = database
      .get<CustomActivity>('custom_activities')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('created_at', Q.desc),
        Q.sortBy('name', Q.asc)
      );
    const paged = limit > 0 ? query.extend(Q.skip(offset), Q.take(limit)) : query;
    return paged.fetch();
  }

  static async getById(id: string): Promise<CustomActivity | null> {
    try {
      const row = await database.get<CustomActivity>('custom_activities').find(id);
      return row.deletedAt ? null : row;
    } catch {
      return null;
    }
  }

  static async create(input: CreateCustomActivityInput): Promise<CustomActivity> {
    const name = normalizeName(input.name);
    const drawing = assertDrawing(input.drawing);
    const intensity = assertIntensity(input.intensity);

    return database.write(async () => {
      const count = await database
        .get<CustomActivity>('custom_activities')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetchCount();
      if (count >= activityRules.custom.maxCount) {
        throw new Error('Too many custom activities');
      }

      const now = Date.now();
      return database.get<CustomActivity>('custom_activities').create((record) => {
        record.name = name;
        record.drawing = drawing;
        record.intensity = intensity;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async update(id: string, patch: UpdateCustomActivityInput): Promise<CustomActivity> {
    const name = patch.name === undefined ? undefined : normalizeName(patch.name);
    const drawing = patch.drawing === undefined ? undefined : assertDrawing(patch.drawing);
    const intensity = patch.intensity === undefined ? undefined : assertIntensity(patch.intensity);

    return database.write(async () => {
      let row: CustomActivity | null = null;
      try {
        row = await database.get<CustomActivity>('custom_activities').find(id);
      } catch {
        row = null;
      }

      if (!row || row.deletedAt) {
        throw new Error('Custom activity not found');
      }

      await row.update((record) => {
        if (name !== undefined) {
          record.name = name;
        }

        if (drawing !== undefined) {
          record.drawing = drawing;
        }

        if (intensity !== undefined) {
          record.intensity = intensity;
        }

        record.updatedAt = Date.now();
      });

      return row;
    });
  }

  static async delete(id: string): Promise<void> {
    await database.write(async (writer) => {
      let row: CustomActivity | null = null;
      try {
        row = await database.get<CustomActivity>('custom_activities').find(id);
      } catch {
        return;
      }

      if (!row || row.deletedAt) {
        return;
      }

      await writer.callWriter(() => row!.markAsDeleted());
    });
  }
}
