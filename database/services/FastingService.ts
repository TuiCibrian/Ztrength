import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Fast from '@/database/models/Fast';
import { FastingError } from '@/utils/fasting/errors';
import { notifyFastingChanged } from '@/utils/fasting/events';
import { getFastingPlan, isFastingPlanId } from '@/utils/fasting/plans';
import { nutritionRules } from '@/utils/rules/nutrition';
import { getTimezoneAt, isTimezoneOffset } from '@/utils/timezone';

export type StartFastInput = {
  planId: string;
  targetMinutes?: number;
  startedAt?: number;
  timezone?: string;
};

const live = Q.where('deleted_at', Q.eq(null));

function normalizeStartedAt(value: number | undefined): number {
  const startedAt = value ?? Date.now();
  if (!Number.isFinite(startedAt)) {
    throw new FastingError('INVALID_START_TIME', 'Invalid fast start time');
  }

  return startedAt;
}

function normalizeEndedAt(value: number): number {
  if (!Number.isFinite(value)) {
    throw new FastingError('INVALID_END_TIME', 'Invalid fast end time');
  }

  return value;
}

function normalizeTimezone(value: string | undefined, startedAt: number): string {
  const timezone = value?.trim();
  if (timezone && isTimezoneOffset(timezone)) {
    return timezone;
  }

  return getTimezoneAt(startedAt);
}

function normalizeTargetMinutes(planId: string, value: number | undefined): number {
  const plan = getFastingPlan(planId);
  if (!plan) {
    throw new FastingError('INVALID_PLAN', 'Choose a valid fasting plan');
  }

  const targetMinutes = value ?? plan.fastingMinutes;
  const { minTargetMinutes, maxTargetMinutes } = nutritionRules.fasting;
  if (
    !Number.isFinite(targetMinutes) ||
    !Number.isInteger(targetMinutes) ||
    targetMinutes < minTargetMinutes ||
    targetMinutes > maxTargetMinutes
  ) {
    throw new FastingError('INVALID_TARGET', 'Invalid fast target');
  }

  return targetMinutes;
}

function assertNotFuture(time: number, now: number): void {
  if (time > now) {
    throw new FastingError('FUTURE_TIME', 'The time cannot be in the future');
  }
}

function assertEndNotBeforeStart(startedAt: number, endedAt: number): void {
  if (endedAt < startedAt) {
    throw new FastingError('END_BEFORE_START', 'The fast cannot end before it starts');
  }
}

function assertNoOverlap(
  rows: readonly Fast[],
  excludeId: string | null,
  startedAt: number,
  endedAt: number | null
): void {
  for (const row of rows) {
    if (row.id === excludeId || row.deletedAt != null) {
      continue;
    }

    const otherEnd = row.endedAt ?? Number.POSITIVE_INFINITY;
    const ownEnd = endedAt ?? Number.POSITIVE_INFINITY;
    if (startedAt < otherEnd && row.startedAt < ownEnd) {
      throw new FastingError('OVERLAP', 'This fast overlaps another fast');
    }
  }
}

async function loadLiveFasts(): Promise<Fast[]> {
  return database.get<Fast>('fasts').query(live).fetch();
}

export class FastingService {
  static async getActive(): Promise<Fast | null> {
    const rows = await database
      .get<Fast>('fasts')
      .query(live, Q.where('ended_at', Q.eq(null)), Q.sortBy('started_at', Q.desc))
      .fetch();
    return rows[0] ?? null;
  }

  static async getById(id: string): Promise<Fast | null> {
    try {
      const row = await database.get<Fast>('fasts').find(id);
      return row.deletedAt == null ? row : null;
    } catch {
      return null;
    }
  }

  static async listHistory(limit = 100): Promise<Fast[]> {
    const rows = await database
      .get<Fast>('fasts')
      .query(live, Q.sortBy('started_at', Q.desc))
      .fetch();
    return limit > 0 ? rows.slice(0, limit) : rows;
  }

  static async start(input: StartFastInput): Promise<Fast> {
    if (!isFastingPlanId(input.planId)) {
      throw new FastingError('INVALID_PLAN', 'Choose a valid fasting plan');
    }

    const targetMinutes = normalizeTargetMinutes(input.planId, input.targetMinutes);
    const startedAt = normalizeStartedAt(input.startedAt);
    const timezone = normalizeTimezone(input.timezone, startedAt);
    const row = await database.write(async () => {
      const now = Date.now();
      assertNotFuture(startedAt, now);
      const rows = await loadLiveFasts();
      if (rows.some((existing) => existing.endedAt == null)) {
        throw new FastingError('OPEN_FAST', 'There is already an open fast');
      }

      assertNoOverlap(rows, null, startedAt, null);

      return database.get<Fast>('fasts').create((record) => {
        record.planId = input.planId;
        record.targetMinutes = targetMinutes;
        record.startedAt = startedAt;
        record.timezone = timezone;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
    notifyFastingChanged();
    return row;
  }

  static async finish(id: string, endedAt: number = Date.now()): Promise<Fast> {
    const cleanEndedAt = normalizeEndedAt(endedAt);
    const row = await database.write(async () => {
      const now = Date.now();
      const found = await database.get<Fast>('fasts').find(id);
      if (found.deletedAt != null) {
        throw new FastingError('NOT_FOUND', 'This fast no longer exists');
      }

      if (found.endedAt != null) {
        throw new FastingError('ALREADY_FINISHED', 'This fast has already finished');
      }

      assertNotFuture(cleanEndedAt, now);
      assertEndNotBeforeStart(found.startedAt, cleanEndedAt);
      assertNoOverlap(await loadLiveFasts(), found.id, found.startedAt, cleanEndedAt);
      await found.update((record) => {
        record.endedAt = cleanEndedAt;
        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }

  static async finishActive(endedAt: number = Date.now()): Promise<Fast> {
    const cleanEndedAt = normalizeEndedAt(endedAt);
    const row = await database.write(async () => {
      const now = Date.now();
      const rows = await database
        .get<Fast>('fasts')
        .query(live, Q.where('ended_at', Q.eq(null)))
        .fetch();
      const found = rows[0];
      if (!found) {
        throw new FastingError('NO_OPEN_FAST', 'There is no open fast');
      }

      assertNotFuture(cleanEndedAt, now);
      assertEndNotBeforeStart(found.startedAt, cleanEndedAt);
      assertNoOverlap(await loadLiveFasts(), found.id, found.startedAt, cleanEndedAt);
      await found.update((record) => {
        record.endedAt = cleanEndedAt;
        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }

  static async updateStart(id: string, startedAt: number, timezone?: string): Promise<Fast> {
    if (!Number.isFinite(startedAt)) {
      throw new FastingError('INVALID_START_TIME', 'Invalid fast start time');
    }

    const row = await database.write(async () => {
      const now = Date.now();
      const found = await database.get<Fast>('fasts').find(id);
      if (found.deletedAt != null) {
        throw new FastingError('NOT_FOUND', 'This fast no longer exists');
      }

      assertNotFuture(startedAt, now);
      if (found.endedAt != null) {
        assertEndNotBeforeStart(startedAt, found.endedAt);
      }

      assertNoOverlap(
        await loadLiveFasts(),
        found.id,
        startedAt,
        found.endedAt == null ? null : found.endedAt
      );
      await found.update((record) => {
        record.startedAt = startedAt;
        if (timezone !== undefined) {
          record.timezone = normalizeTimezone(timezone, startedAt);
        }

        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }

  static async updateEnd(id: string, endedAt: number): Promise<Fast> {
    const cleanEndedAt = normalizeEndedAt(endedAt);
    const row = await database.write(async () => {
      const now = Date.now();
      const found = await database.get<Fast>('fasts').find(id);
      if (found.deletedAt != null) {
        throw new FastingError('NOT_FOUND', 'This fast no longer exists');
      }

      if (found.endedAt == null) {
        throw new FastingError('NOT_FINISHED', 'This fast has not finished yet');
      }

      assertNotFuture(cleanEndedAt, now);
      assertEndNotBeforeStart(found.startedAt, cleanEndedAt);
      assertNoOverlap(await loadLiveFasts(), found.id, found.startedAt, cleanEndedAt);
      await found.update((record) => {
        record.endedAt = cleanEndedAt;
        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }

  static async updateFinishedRange(
    id: string,
    startedAt: number,
    endedAt: number,
    timezone?: string
  ): Promise<Fast> {
    if (!Number.isFinite(startedAt)) {
      throw new FastingError('INVALID_START_TIME', 'Invalid fast start time');
    }

    const cleanEndedAt = normalizeEndedAt(endedAt);
    const row = await database.write(async () => {
      const now = Date.now();
      const found = await database.get<Fast>('fasts').find(id);
      if (found.deletedAt != null) {
        throw new FastingError('NOT_FOUND', 'This fast no longer exists');
      }

      if (found.endedAt == null) {
        throw new FastingError('NOT_FINISHED', 'This fast has not finished yet');
      }

      assertNotFuture(startedAt, now);
      assertNotFuture(cleanEndedAt, now);
      assertEndNotBeforeStart(startedAt, cleanEndedAt);
      assertNoOverlap(await loadLiveFasts(), found.id, startedAt, cleanEndedAt);
      await found.update((record) => {
        record.startedAt = startedAt;
        record.endedAt = cleanEndedAt;
        if (timezone !== undefined) {
          record.timezone = normalizeTimezone(timezone, startedAt);
        }

        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }

  static async delete(id: string): Promise<void> {
    await database.write(async (writer) => {
      const row = await database.get<Fast>('fasts').find(id);
      if (row.deletedAt != null) {
        return;
      }

      await writer.callWriter(() => row.markAsDeleted());
    });
    notifyFastingChanged();
  }

  static async restore(id: string): Promise<Fast> {
    const row = await database.write(async () => {
      const found = await database.get<Fast>('fasts').find(id);
      if (found.deletedAt == null) {
        return found;
      }

      const now = Date.now();
      const endedAt = found.endedAt ?? null;
      normalizeTargetMinutes(found.planId, found.targetMinutes);
      assertNotFuture(found.startedAt, now);
      if (endedAt !== null) {
        assertNotFuture(endedAt, now);
        assertEndNotBeforeStart(found.startedAt, endedAt);
      }

      const rows = await loadLiveFasts();
      if (endedAt === null && rows.some((existing) => existing.endedAt == null)) {
        throw new FastingError('OPEN_FAST', 'There is already an open fast');
      }

      assertNoOverlap(rows, found.id, found.startedAt, endedAt);
      await found.update((record) => {
        record.deletedAt = undefined;
        record.updatedAt = now;
      });
      return found;
    });
    notifyFastingChanged();
    return row;
  }
}
