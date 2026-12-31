import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import ProgressPhoto from '@/database/models/ProgressPhoto';
import { localDayStartMs } from '@/utils/calendarDate';
import { deletePersonalPhoto } from '@/utils/personalPhotoFiles';
import { getTimezoneAt } from '@/utils/timezone';

export class ProgressPhotoService {
  static photosQuery() {
    return database
      .get<ProgressPhoto>('progress_photos')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('created_at', Q.desc)
      );
  }

  static async add({
    date,
    photo,
  }: {
    date: Date | number;
    photo: string;
  }): Promise<ProgressPhoto> {
    const day = localDayStartMs(new Date(date));

    return database.write(async () => {
      const now = Date.now();

      return database.get<ProgressPhoto>('progress_photos').create((record) => {
        record.date = day;
        record.timezone = getTimezoneAt(day);
        record.photo = photo;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async remove(id: string): Promise<void> {
    const stored = await database.write(async () => {
      const record = await database.get<ProgressPhoto>('progress_photos').find(id);
      const photo = record.photo;
      const now = Date.now();
      await record.update((draft) => {
        draft.photo = '';
        draft.deletedAt = draft.deletedAt ?? now;
        draft.updatedAt = now;
      });

      return photo;
    });

    await deletePersonalPhoto('progress', stored);
  }
}
