import { decryptDatabaseValue } from '@/utils/encryption';

import { encryptNumber, encryptOptionalString } from './encryptionHelpers';

export type HealthReadingPlainFields = {
  systolic?: number;
  diastolic?: number;
  value?: number;
  context?: string;
  note?: string;
};

export type HealthReadingEncryptedFields = {
  systolic?: string;
  diastolic?: string;
  value?: string;
  context?: string;
  note?: string;
};

async function encryptOptionalNumber(
  value: number | null | undefined
): Promise<string | undefined> {
  if (value == null || !Number.isFinite(value)) {
    return undefined;
  }

  const encrypted = await encryptNumber(value);
  return encrypted || undefined;
}

export async function encryptHealthReadingFields(
  plain: HealthReadingPlainFields
): Promise<HealthReadingEncryptedFields> {
  const [systolic, diastolic, value, context, note] = await Promise.all([
    encryptOptionalNumber(plain.systolic),
    encryptOptionalNumber(plain.diastolic),
    encryptOptionalNumber(plain.value),
    plain.context?.trim() ? encryptOptionalString(plain.context.trim()) : Promise.resolve(''),
    plain.note?.trim() ? encryptOptionalString(plain.note.trim()) : Promise.resolve(''),
  ]);

  return {
    systolic,
    diastolic,
    value,
    context: context || undefined,
    note: note || undefined,
  };
}

async function decryptOptionalNumber(value: unknown): Promise<number | undefined> {
  if (value == null || String(value).trim() === '') {
    return undefined;
  }

  const raw = String(value).trim();
  try {
    const text = await decryptDatabaseValue(raw);
    if (text.trim() !== '') {
      const parsed = Number(text);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Plaintext numbers from an edited or older dump are accepted below.
  }

  const direct = Number(raw);
  return Number.isFinite(direct) ? direct : undefined;
}

async function decryptOptionalText(value: unknown): Promise<string | undefined> {
  if (value == null || String(value).trim() === '') {
    return undefined;
  }

  const raw = String(value);
  try {
    const text = await decryptDatabaseValue(raw);
    if (text.trim() !== '') {
      return text;
    }
  } catch {
    // Plaintext context or note from an edited or older dump is accepted below.
  }

  return raw.trim() || undefined;
}

export async function decryptHealthReadingFields(row: {
  systolic?: unknown;
  diastolic?: unknown;
  value?: unknown;
  context?: unknown;
  note?: unknown;
}): Promise<HealthReadingPlainFields> {
  const [systolic, diastolic, value, context, note] = await Promise.all([
    decryptOptionalNumber(row.systolic),
    decryptOptionalNumber(row.diastolic),
    decryptOptionalNumber(row.value),
    decryptOptionalText(row.context),
    decryptOptionalText(row.note),
  ]);

  return { systolic, diastolic, value, context, note };
}

export async function decryptHealthReadingExportRow(
  row: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (row._decrypted === true) {
    return row;
  }

  const plain = await decryptHealthReadingFields(row);
  const next: Record<string, unknown> = { ...row, _decrypted: true };
  for (const key of ['systolic', 'diastolic', 'value', 'context', 'note'] as const) {
    if (plain[key] === undefined) {
      delete next[key];
    } else {
      next[key] = plain[key];
    }
  }

  return next;
}

export async function encryptHealthReadingImportRow(
  row: Record<string, unknown>
): Promise<HealthReadingEncryptedFields> {
  const plain =
    row._decrypted === true
      ? {
          systolic: row.systolic == null ? undefined : Number(row.systolic),
          diastolic: row.diastolic == null ? undefined : Number(row.diastolic),
          value: row.value == null ? undefined : Number(row.value),
          context: row.context == null ? undefined : String(row.context),
          note: row.note == null ? undefined : String(row.note),
        }
      : await decryptHealthReadingFields(row);

  return encryptHealthReadingFields(plain);
}
