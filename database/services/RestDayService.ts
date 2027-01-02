import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import RestDay from '@/database/models/RestDay';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import {
  type DayKeyRange,
  dayKeyRangeForLocalDate,
  localDayStartMs,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { getTimezoneAt, isTimezoneOffset, normalizeTimezoneToOffset } from '@/utils/timezone';

export type EditRestDayInput = {
  date?: number;
  timezone?: string;
};

const live = Q.where('deleted_at', Q.eq(null));

function normalizeDay(day: Date | number): { date: number; timezone: string } {
  const base = new Date(day);
  if (Number.isNaN(base.getTime())) {
    throw new Error('Invalid rest day');
  }

  const date = localDayStartMs(base);
  return { date, timezone: getTimezoneAt(date) };
}

function normalizeTimezone(value: string | undefined, date: number): string {
  const timezone = value?.trim();
  if (!timezone) {
    return getTimezoneAt(date);
  }

  if (isTimezoneOffset(timezone)) {
    return timezone;
  }

  return normalizeTimezoneToOffset(timezone, new Date(date));
}

async function fetchRowsForDay(day: Date | number): Promise<RestDay[]> {
  const range = dayKeyRangeForLocalDate(new Date(day));
  const raw = await database
    .get<RestDay>('rest_days')
    .query(...dayRangeClauses(range), Q.sortBy('created_at', Q.asc))
    .fetch();
  return range.filterRecords(raw);
}

export class RestDayService {
  static async list(): Promise<RestDay[]> {
    return database
      .get<RestDay>('rest_days')
      .query(live, Q.sortBy('date', Q.desc), Q.sortBy('created_at', Q.desc))
      .fetch();
  }

  static async getPaginated(limit: number, offset: number): Promise<RestDay[]> {
    const query = database
      .get<RestDay>('rest_days')
      .query(live, Q.sortBy('date', Q.desc), Q.sortBy('created_at', Q.desc));
    const paged = limit > 0 ? query.extend(Q.skip(offset), Q.take(limit)) : query;
    return paged.fetch();
  }

  static async getById(id: string): Promise<RestDay | null> {
    try {
      const row = await database.get<RestDay>('rest_days').find(id);
      return row.deletedAt == null ? row : null;
    } catch {
      return null;
    }
  }

  static async isRestDay(day: Date | number): Promise<boolean> {
    const rows = await fetchRowsForDay(day);
    return rows.some((row) => row.deletedAt == null);
  }

  static async getRestDayKeysForRange(range: DayKeyRange): Promise<Set<number>> {
    const rows = await database
      .get<RestDay>('rest_days')
      .query(live, ...dayRangeClauses(range))
      .fetch();
    return new Set(
      range.filterRecords(rows).map((row) => utcNormalizedDayKey(row.date, row.timezone))
    );
  }

  static async markRestDay(day: Date | number): Promise<RestDay> {
    const normalized = normalizeDay(day);
    return database.write(async () => {
      const rows = await fetchRowsForDay(normalized.date);
      const active = rows.filter((row) => row.deletedAt == null);
      const now = Date.now();

      if (active.length > 0) {
        const [keep, ...duplicates] = active;
        if (duplicates.length > 0) {
          await database.batch(...duplicates.map((row) => prepareSoftDelete(row, now)));
        }

        return keep;
      }

      const deleted = rows.find((row) => row.deletedAt != null);
      if (deleted) {
        await deleted.update((record) => {
          record.date = normalized.date;
          record.timezone = normalized.timezone;
          record.deletedAt = undefined;
          record.updatedAt = now;
        });
        return deleted;
      }

      return database.get<RestDay>('rest_days').create((record) => {
        record.date = normalized.date;
        record.timezone = normalized.timezone;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async unmarkRestDay(day: Date | number): Promise<void> {
    const normalized = normalizeDay(day);
    await database.write(async (writer) => {
      const rows = await fetchRowsForDay(normalized.date);
      const active = rows.filter((row) => row.deletedAt == null);
      for (const row of active) {
        await writer.callWriter(() => row.markAsDeleted());
      }
    });
  }

  static async toggleRestDay(day: Date | number): Promise<boolean> {
    const normalized = normalizeDay(day);
    return database.write(async (writer) => {
      const rows = await fetchRowsForDay(normalized.date);
      const active = rows.filter((row) => row.deletedAt == null);
      if (active.length > 0) {
        for (const row of active) {
          await writer.callWriter(() => row.markAsDeleted());
        }

        return false;
      }

      const now = Date.now();
      const deleted = rows.find((row) => row.deletedAt != null);
      if (deleted) {
        await deleted.update((record) => {
          record.date = normalized.date;
          record.timezone = normalized.timezone;
          record.deletedAt = undefined;
          record.updatedAt = now;
        });
      } else {
        await database.get<RestDay>('rest_days').create((record) => {
          record.date = normalized.date;
          record.timezone = normalized.timezone;
          record.createdAt = now;
          record.updatedAt = now;
        });
      }

      return true;
    });
  }

  static async edit(id: string, patch: EditRestDayInput): Promise<RestDay> {
    return database.write(async () => {
      const row = await RestDayService.getById(id);
      if (!row) {
        throw new Error('Rest day not found');
      }

      const date = patch.date === undefined ? row.date : normalizeDay(patch.date).date;
      let timezone = row.timezone;
      if (patch.timezone !== undefined) {
        timezone = normalizeTimezone(patch.timezone, date);
      } else if (patch.date !== undefined) {
        timezone = getTimezoneAt(date);
      }

      const now = Date.now();

      const targetRows =
        patch.date === undefined
          ? []
          : (await fetchRowsForDay(date)).filter(
              (candidate) => candidate.id !== row.id && candidate.deletedAt == null
            );

      await row.update((record) => {
        record.date = date;
        record.timezone = timezone;
        record.updatedAt = now;
      });

      if (targetRows.length > 0) {
        await database.batch(...targetRows.map((candidate) => prepareSoftDelete(candidate, now)));
      }

      return row;
    });
  }

  static async delete(id: string): Promise<void> {
    await database.write(async (writer) => {
      const row = await RestDayService.getById(id);
      if (!row) {
        return;
      }

      await writer.callWriter(() => row.markAsDeleted());
    });
  }
}
