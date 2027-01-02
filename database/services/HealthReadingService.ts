import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import {
  encryptHealthReadingFields,
  type HealthReadingPlainFields,
} from '@/database/healthReadingCrypto';
import HealthReading from '@/database/models/HealthReading';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import {
  HEALTH_READING_KINDS,
  HEALTH_READING_SOURCES,
  type HealthReadingKind,
  type HealthReadingSource,
} from '@/database/v13Schema';
import { getTimezoneAt, isTimezoneOffset, normalizeTimezoneToOffset } from '@/utils/timezone';

export type SaveHealthReadingInput = {
  kind: HealthReadingKind;
  measuredAt: number;
  timezone?: string;
  source?: HealthReadingSource;
  sourceRecordId?: string | null;
  systolic?: number | null;
  diastolic?: number | null;
  value?: number | null;
  context?: string | null;
  note?: string | null;
};

export type UpdateHealthReadingInput = Partial<SaveHealthReadingInput>;

const live = Q.where('deleted_at', Q.eq(null));

function assertKind(value: unknown): HealthReadingKind {
  if (!(HEALTH_READING_KINDS as readonly unknown[]).includes(value)) {
    throw new Error('Invalid health reading kind');
  }

  return value as HealthReadingKind;
}

function assertSource(value: unknown): HealthReadingSource {
  if (!(HEALTH_READING_SOURCES as readonly unknown[]).includes(value)) {
    throw new Error('Invalid health reading source');
  }

  return value as HealthReadingSource;
}

function normalizeMeasuredAt(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Invalid health reading time');
  }

  return value;
}

function normalizeTimezone(value: string | undefined, measuredAt: number): string {
  const timezone = value?.trim();
  if (!timezone) {
    return getTimezoneAt(measuredAt);
  }

  if (isTimezoneOffset(timezone)) {
    return timezone;
  }

  return normalizeTimezoneToOffset(timezone, new Date(measuredAt));
}

function normalizeSourceRecordId(
  source: HealthReadingSource,
  value: string | null | undefined
): string | undefined {
  const trimmed = value?.trim();
  if (source === 'manual') {
    return undefined;
  }

  if (!trimmed) {
    throw new Error('A health reading from Health needs its source record id');
  }

  return trimmed;
}

function requirePositive(value: number | null | undefined, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid health reading ${field}`);
  }

  return value;
}

function optionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function normalizePlainValues(
  kind: HealthReadingKind,
  input: {
    systolic?: number | null;
    diastolic?: number | null;
    value?: number | null;
    context?: string | null;
    note?: string | null;
  }
): HealthReadingPlainFields {
  const context = optionalText(input.context);
  const note = optionalText(input.note);
  if (kind === 'blood_pressure') {
    return {
      systolic: requirePositive(input.systolic, 'systolic'),
      diastolic: requirePositive(input.diastolic, 'diastolic'),
      context,
      note,
    };
  }

  return {
    value: requirePositive(input.value, kind === 'glucose' ? 'glucose' : 'pulse'),
    context,
    note,
  };
}

async function findLiveBySourceRecordId(sourceRecordId: string): Promise<HealthReading[]> {
  return database
    .get<HealthReading>('health_readings')
    .query(Q.where('source_record_id', sourceRecordId), live, Q.sortBy('created_at', Q.asc))
    .fetch();
}

function applyFields(
  record: HealthReading,
  fields: {
    kind: HealthReadingKind;
    measuredAt: number;
    timezone: string;
    source: HealthReadingSource;
    sourceRecordId?: string;
  },
  encrypted: Awaited<ReturnType<typeof encryptHealthReadingFields>>
): void {
  record.kind = fields.kind;
  record.measuredAt = fields.measuredAt;
  record.timezone = fields.timezone;
  record.source = fields.source;
  record.sourceRecordId = fields.sourceRecordId;
  record.systolicRaw = encrypted.systolic;
  record.diastolicRaw = encrypted.diastolic;
  record.valueRaw = encrypted.value;
  record.contextRaw = encrypted.context;
  record.noteRaw = encrypted.note;
}

export class HealthReadingService {
  static async list(): Promise<HealthReading[]> {
    return database
      .get<HealthReading>('health_readings')
      .query(live, Q.sortBy('measured_at', Q.desc), Q.sortBy('created_at', Q.desc))
      .fetch();
  }

  static async listByKind(kind: HealthReadingKind): Promise<HealthReading[]> {
    return database
      .get<HealthReading>('health_readings')
      .query(
        live,
        Q.where('kind', kind),
        Q.sortBy('measured_at', Q.desc),
        Q.sortBy('created_at', Q.desc)
      )
      .fetch();
  }

  static async getPaginated(limit: number, offset: number): Promise<HealthReading[]> {
    const query = database
      .get<HealthReading>('health_readings')
      .query(live, Q.sortBy('measured_at', Q.desc), Q.sortBy('created_at', Q.desc));
    const paged = limit > 0 ? query.extend(Q.skip(offset), Q.take(limit)) : query;
    return paged.fetch();
  }

  static async getById(id: string): Promise<HealthReading | null> {
    try {
      const row = await database.get<HealthReading>('health_readings').find(id);
      return row.deletedAt == null ? row : null;
    } catch {
      return null;
    }
  }

  static async findBySourceRecordId(sourceRecordId: string): Promise<HealthReading | null> {
    const rows = await findLiveBySourceRecordId(sourceRecordId.trim());
    return rows[0] ?? null;
  }

  static async findExistingSourceRecordIds(
    sourceRecordIds: readonly string[]
  ): Promise<Set<string>> {
    if (sourceRecordIds.length === 0) {
      return new Set();
    }

    const rows = await database
      .get<HealthReading>('health_readings')
      .query(Q.where('source_record_id', Q.oneOf([...sourceRecordIds])))
      .fetch();
    return new Set(
      rows
        .map((row) => row.sourceRecordId)
        .filter((value): value is string => typeof value === 'string' && value.length > 0)
    );
  }

  static async undoDelete(id: string): Promise<HealthReading | null> {
    return database.write(async () => {
      let row: HealthReading | null = null;
      try {
        row = await database.get<HealthReading>('health_readings').find(id);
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

  static async save(input: SaveHealthReadingInput): Promise<HealthReading> {
    const kind = assertKind(input.kind);
    const measuredAt = normalizeMeasuredAt(input.measuredAt);
    const source = assertSource(input.source ?? 'manual');
    const sourceRecordId = normalizeSourceRecordId(source, input.sourceRecordId);
    const timezone = normalizeTimezone(input.timezone, measuredAt);
    const plain = normalizePlainValues(kind, input);
    const encrypted = await encryptHealthReadingFields(plain);

    return database.write(async () => {
      const collection = database.get<HealthReading>('health_readings');
      const existing =
        source === 'health' && sourceRecordId ? await findLiveBySourceRecordId(sourceRecordId) : [];
      const [keep, ...duplicates] = existing;
      const now = Date.now();

      if (keep) {
        if (duplicates.length > 0) {
          await database.batch(...duplicates.map((row) => prepareSoftDelete(row, now)));
        }

        await keep.update((record) => {
          applyFields(record, { kind, measuredAt, timezone, source, sourceRecordId }, encrypted);
          record.updatedAt = now;
        });
        return keep;
      }

      return collection.create((record) => {
        applyFields(record, { kind, measuredAt, timezone, source, sourceRecordId }, encrypted);
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async create(input: SaveHealthReadingInput): Promise<HealthReading> {
    return HealthReadingService.save(input);
  }

  static async update(id: string, patch: UpdateHealthReadingInput): Promise<HealthReading> {
    return database.write(async () => {
      const row = await HealthReadingService.getById(id);
      if (!row) {
        throw new Error('Health reading not found');
      }

      const existingPlain = await row.getDecrypted();
      const kind = assertKind(patch.kind ?? row.kind);
      const measuredAt = normalizeMeasuredAt(patch.measuredAt ?? row.measuredAt);
      const source = assertSource(patch.source ?? row.source);
      const sourceRecordId = normalizeSourceRecordId(
        source,
        patch.sourceRecordId === undefined ? row.sourceRecordId : patch.sourceRecordId
      );
      let timezone = row.timezone;
      if (patch.timezone !== undefined) {
        timezone = normalizeTimezone(patch.timezone, measuredAt);
      } else if (patch.measuredAt !== undefined) {
        timezone = getTimezoneAt(measuredAt);
      }

      const merged = {
        systolic: patch.systolic === undefined ? existingPlain.systolic : patch.systolic,
        diastolic: patch.diastolic === undefined ? existingPlain.diastolic : patch.diastolic,
        value: patch.value === undefined ? existingPlain.value : patch.value,
        context: patch.context === undefined ? existingPlain.context : patch.context,
        note: patch.note === undefined ? existingPlain.note : patch.note,
      };
      const plain = normalizePlainValues(kind, merged);
      const encrypted = await encryptHealthReadingFields(plain);
      const now = Date.now();

      const duplicates =
        source === 'health' && sourceRecordId
          ? (await findLiveBySourceRecordId(sourceRecordId)).filter(
              (candidate) => candidate.id !== row.id
            )
          : [];

      await row.update((record) => {
        applyFields(record, { kind, measuredAt, timezone, source, sourceRecordId }, encrypted);
        record.updatedAt = now;
      });

      if (duplicates.length > 0) {
        await database.batch(...duplicates.map((candidate) => prepareSoftDelete(candidate, now)));
      }

      return row;
    });
  }

  static async delete(id: string): Promise<void> {
    await database.write(async (writer) => {
      const row = await HealthReadingService.getById(id);
      if (!row) {
        return;
      }

      await writer.callWriter(() => row.markAsDeleted());
    });
  }
}
