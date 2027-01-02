import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

import type { HealthReadingPlainFields } from '@/database/healthReadingCrypto';
import { decryptHealthReadingFields } from '@/database/healthReadingCrypto';
import type { HealthReadingKind, HealthReadingSource } from '@/database/v13Schema';

export default class HealthReading extends Model {
  static table = 'health_readings';

  @field('kind') declare kind: HealthReadingKind;
  @field('measured_at') declare measuredAt: number;
  @field('timezone') declare timezone: string;
  @field('source') declare source: HealthReadingSource;
  @field('source_record_id') sourceRecordId?: string;
  @field('systolic') systolicRaw?: string;
  @field('diastolic') diastolicRaw?: string;
  @field('value') valueRaw?: string;
  @field('context') contextRaw?: string;
  @field('note') noteRaw?: string;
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

  async getDecrypted(): Promise<HealthReadingPlainFields> {
    return decryptHealthReadingFields({
      systolic: this.systolicRaw,
      diastolic: this.diastolicRaw,
      value: this.valueRaw,
      context: this.contextRaw,
      note: this.noteRaw,
    });
  }
}
