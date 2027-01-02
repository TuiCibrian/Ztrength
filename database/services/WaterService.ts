import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import WaterLog from '@/database/models/WaterLog';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { dayKeyRange, dayKeyRangeForLocalDate, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { getTimezoneAt, isTimezoneOffset } from '@/utils/timezone';
import { truncateCodePoints } from '@/utils/truncateCodePoints';
import {
  BUILT_IN_CONTAINER_IDS,
  type ContainerDrawing,
  isContainerDrawing,
  waterRules,
} from '@/utils/water/rules';
import { sumWaterMl, waterTotalMl } from '@/utils/water/weeklyAverage';

export type WaterLogSnapshot = {
  id: string;
  amountMl: number;
  loggedAt: number;
  timezone: string;
  containerName: string | null;
  containerDrawing: ContainerDrawing | null;
  createdAt: number;
  updatedAt: number;
};

export type AddWaterInput = {
  amountMl: number;
  loggedAt?: number;
  timezone?: string;
  containerName?: string | null;
  containerDrawing?: ContainerDrawing | null;
};

export type EditWaterInput = {
  amountMl?: number;
  loggedAt?: number;
  timezone?: string;
  containerName?: string | null;
  containerDrawing?: ContainerDrawing | null;
};

type PreparedWaterFields = {
  amountMl: number;
  loggedAt: number;
  timezone: string;
  containerName: string | null;
  containerDrawing: ContainerDrawing | null;
};

function normalizeAmountMl(value: number): number {
  const { minAmountMl, maxAmountMl } = waterRules.logs;
  if (!Number.isFinite(value)) {
    throw new Error('Invalid water amount');
  }

  const amount = Math.round(value);
  if (amount < minAmountMl || amount > maxAmountMl) {
    throw new Error('Invalid water amount');
  }

  return amount;
}

function normalizeLoggedAt(value: number | undefined): number {
  const loggedAt = value ?? Date.now();
  if (!Number.isFinite(loggedAt)) {
    throw new Error('Invalid water moment');
  }

  return loggedAt;
}

function normalizeTimezone(value: string | undefined, loggedAt: number): string {
  const timezone = value?.trim();
  if (timezone && isTimezoneOffset(timezone)) {
    return timezone;
  }

  return getTimezoneAt(loggedAt);
}

function normalizeContainerName(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const name = truncateCodePoints(value.trim(), waterRules.containers.maxNameLength);
  return name || null;
}

function normalizeContainerDrawing(
  value: ContainerDrawing | null | undefined
): ContainerDrawing | null {
  if (value == null) {
    return null;
  }

  if (!isContainerDrawing(value)) {
    throw new Error('Invalid container drawing');
  }

  return value;
}

function toSnapshot(log: WaterLog): WaterLogSnapshot {
  return {
    id: log.id,
    amountMl: log.amountMl,
    loggedAt: log.loggedAt,
    timezone: log.timezone,
    containerName: log.containerName ?? null,
    containerDrawing: log.containerDrawing ?? null,
    createdAt: log.createdAt,
    updatedAt: log.updatedAt,
  };
}

function newestFirst(a: WaterLog, b: WaterLog): number {
  return b.loggedAt - a.loggedAt || b.createdAt - a.createdAt || b.id.localeCompare(a.id);
}

function dayRange(day: Date | number) {
  return dayKeyRangeForLocalDate(new Date(day));
}

function rangeForDates(startDate: Date | number, endDate: Date | number) {
  return dayKeyRange(
    utcDayKeyFromLocalDate(new Date(startDate)),
    utcDayKeyFromLocalDate(new Date(endDate))
  );
}

async function fetchLogsForRange(range: ReturnType<typeof dayKeyRangeForLocalDate>) {
  const rows = await database
    .get<WaterLog>('water_logs')
    .query(
      Q.where('deleted_at', Q.eq(null)),
      ...dayRangeClauses(range, 'logged_at'),
      Q.sortBy('logged_at', Q.desc),
      Q.sortBy('created_at', Q.desc)
    )
    .fetch();

  return rows.filter((row) => range.matches(row.loggedAt, row.timezone)).sort(newestFirst);
}

async function createLogInWriter(input: PreparedWaterFields): Promise<WaterLog> {
  const now = Date.now();
  return database.get<WaterLog>('water_logs').create((record) => {
    record.amountMl = input.amountMl;
    record.loggedAt = input.loggedAt;
    record.timezone = input.timezone;
    record.containerName = input.containerName;
    record.containerDrawing = input.containerDrawing;
    record.createdAt = now;
    record.updatedAt = now;
  });
}

function prepareNewFields(input: AddWaterInput): PreparedWaterFields {
  const loggedAt = normalizeLoggedAt(input.loggedAt);
  return {
    amountMl: normalizeAmountMl(input.amountMl),
    loggedAt,
    timezone: normalizeTimezone(input.timezone, loggedAt),
    containerName: normalizeContainerName(input.containerName),
    containerDrawing: normalizeContainerDrawing(input.containerDrawing),
  };
}

export class WaterService {
  static async getLogsForDay(day: Date | number = Date.now()): Promise<WaterLog[]> {
    return fetchLogsForRange(dayRange(day));
  }

  static async getPaginated(limit: number, offset: number): Promise<WaterLog[]> {
    const query = database
      .get<WaterLog>('water_logs')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('logged_at', Q.desc),
        Q.sortBy('created_at', Q.desc)
      );
    const paged = limit > 0 ? query.extend(Q.skip(offset), Q.take(limit)) : query;
    return paged.fetch();
  }

  static async getLogsForRange(
    startDate: Date | number,
    endDate: Date | number
  ): Promise<WaterLog[]> {
    return fetchLogsForRange(rangeForDates(startDate, endDate));
  }

  static async getTotalForDayMl(day: Date | number = Date.now()): Promise<number> {
    return sumWaterMl((await WaterService.getLogsForDay(day)).map(({ amountMl }) => amountMl));
  }

  static async getTotalForRangeMl(
    startDate: Date | number,
    endDate: Date | number
  ): Promise<number> {
    const logs = await WaterService.getLogsForRange(startDate, endDate);
    return waterTotalMl(logs);
  }

  static async add(input: AddWaterInput): Promise<WaterLog> {
    const fields = prepareNewFields(input);
    return database.write(() => createLogInWriter(fields));
  }

  static async addFromContainer(
    containerId: string,
    options: { loggedAt?: number; timezone?: string } = {}
  ): Promise<WaterLog> {
    const resolvedId = WaterContainerService.resolveId(containerId);
    return database.write(async () => {
      const container = await WaterContainerService.getById(resolvedId);
      if (!container) {
        throw new Error('Container not found');
      }

      const loggedAt = normalizeLoggedAt(options.loggedAt);
      return createLogInWriter({
        amountMl: normalizeAmountMl(container.amountMl),
        loggedAt,
        timezone: normalizeTimezone(options.timezone, loggedAt),
        containerName: normalizeContainerName(container.name),
        containerDrawing: normalizeContainerDrawing(container.drawing),
      });
    });
  }

  static async addGlass(options: { loggedAt?: number; timezone?: string } = {}): Promise<WaterLog> {
    return WaterService.addFromContainer(BUILT_IN_CONTAINER_IDS.glass, options);
  }

  static async removeLast(
    options: { day?: Date | number; now?: number } = {}
  ): Promise<WaterLogSnapshot | null> {
    const day = options.day ?? options.now ?? Date.now();
    return database.write(async (writer) => {
      const logs = await fetchLogsForRange(dayRange(day));
      const newest = logs[0];
      if (!newest) {
        return null;
      }

      const snapshot = toSnapshot(newest);
      await writer.callWriter(() => newest.markAsDeleted());
      return snapshot;
    });
  }

  static async edit(id: string, patch: EditWaterInput): Promise<WaterLog> {
    const nextAmount = patch.amountMl === undefined ? undefined : normalizeAmountMl(patch.amountMl);
    const nextLoggedAt =
      patch.loggedAt === undefined ? undefined : normalizeLoggedAt(patch.loggedAt);
    const nextContainerName =
      patch.containerName === undefined ? undefined : normalizeContainerName(patch.containerName);
    const nextContainerDrawing =
      patch.containerDrawing === undefined
        ? undefined
        : normalizeContainerDrawing(patch.containerDrawing);

    return database.write(async () => {
      let row: WaterLog | null = null;
      try {
        row = await database.get<WaterLog>('water_logs').find(id);
      } catch {
        row = null;
      }

      if (!row || row.deletedAt) {
        throw new Error('Water log not found');
      }

      const now = Date.now();
      await row.update((record) => {
        if (nextAmount !== undefined) {
          record.amountMl = nextAmount;
        }

        if (nextLoggedAt !== undefined) {
          record.loggedAt = nextLoggedAt;
        }

        if (patch.timezone !== undefined) {
          record.timezone = normalizeTimezone(patch.timezone, nextLoggedAt ?? record.loggedAt);
        } else if (nextLoggedAt !== undefined) {
          record.timezone = getTimezoneAt(nextLoggedAt);
        }

        if (nextContainerName !== undefined) {
          record.containerName = nextContainerName;
        }

        if (nextContainerDrawing !== undefined) {
          record.containerDrawing = nextContainerDrawing;
        }

        record.updatedAt = now;
      });

      return row;
    });
  }

  static async delete(id: string): Promise<WaterLogSnapshot | null> {
    return database.write(async (writer) => {
      let row: WaterLog | null = null;
      try {
        row = await database.get<WaterLog>('water_logs').find(id);
      } catch {
        return null;
      }

      if (!row) {
        return null;
      }

      const snapshot = toSnapshot(row);
      if (!row.deletedAt) {
        await writer.callWriter(() => row!.markAsDeleted());
      }

      return snapshot;
    });
  }

  static async undoDelete(id: string): Promise<WaterLog | null> {
    return database.write(async () => {
      let row: WaterLog | null = null;
      try {
        row = await database.get<WaterLog>('water_logs').find(id);
      } catch {
        return null;
      }

      if (!row) {
        return null;
      }

      if (!row.deletedAt) {
        return row;
      }

      await row.update((record) => {
        record.deletedAt = undefined;
        record.updatedAt = Date.now();
      });

      return row;
    });
  }
}
