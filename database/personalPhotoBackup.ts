import type { PersonalPhotoKind } from '@/utils/personalPhotoFiles';

type Row = Record<string, unknown>;

const PHOTO_TABLES: Record<string, { kind: PersonalPhotoKind; column: string; empty: '' | null }> =
  {
    users: { kind: 'avatar', column: 'avatar_photo', empty: null },
    progress_photos: { kind: 'progress', column: 'photo', empty: '' },
  };

const EMBEDDED_KEY = '_photo_base64';
const MAX_PHOTO_BASE64_LENGTH = 14 * 1024 * 1024;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const DATA_URI = /^data:image\/(?:jpeg|png);base64,/;

function isPhotoBase64(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_PHOTO_BASE64_LENGTH &&
    (value.startsWith('/9j/') || value.startsWith('iVBORw0KGgo')) &&
    BASE64.test(value)
  );
}

const loadPhotoFiles = () => import('@/utils/personalPhotoFiles');

export async function embedPersonalPhotos(tableName: string, rows: Row[]): Promise<Row[]> {
  const table = PHOTO_TABLES[tableName];
  if (!table) {
    return rows;
  }

  const result: Row[] = [];
  for (const row of rows) {
    const stored = row[table.column];
    if (typeof stored !== 'string' || !stored) {
      result.push(row);
      continue;
    }

    const base64 =
      row.deleted_at == null
        ? await (await loadPhotoFiles()).readPersonalPhotoBase64(table.kind, stored)
        : null;
    result.push({
      ...row,
      [table.column]: table.empty,
      ...(base64 ? { [EMBEDDED_KEY]: base64 } : {}),
    });
  }

  return result;
}

export class RestoredPhotos {
  private written: { kind: PersonalPhotoKind; stored: string }[] = [];
  private committed = false;

  async restore(tableName: string, row: Row): Promise<boolean> {
    const table = PHOTO_TABLES[tableName];
    if (!table) {
      return true;
    }

    const embedded = row[EMBEDDED_KEY];
    delete row[EMBEDDED_KEY];

    const value = row[table.column];
    let stored: string | null = null;
    if (embedded !== undefined) {
      stored = await this.write(table.kind, embedded);
    } else if (typeof value === 'string' && value) {
      stored = await this.adopt(table.kind, value);
    }

    if (stored === null && tableName === 'progress_photos') {
      return false;
    }

    if (stored !== null || value !== undefined) {
      row[table.column] = stored;
    }

    return true;
  }

  commit(): void {
    this.committed = true;
  }

  async discardUncommitted(): Promise<void> {
    if (this.committed) {
      return;
    }

    for (const { kind, stored } of this.written.splice(0)) {
      await (await loadPhotoFiles()).deletePersonalPhoto(kind, stored);
    }
  }

  private async write(kind: PersonalPhotoKind, base64: unknown): Promise<string | null> {
    if (!isPhotoBase64(base64)) {
      return null;
    }

    try {
      const stored = await (await loadPhotoFiles()).writePersonalPhotoBase64(kind, base64);
      this.written.push({ kind, stored });

      return stored;
    } catch {
      return null;
    }
  }

  private async adopt(kind: PersonalPhotoKind, value: string): Promise<string | null> {
    if (DATA_URI.test(value)) {
      return this.write(kind, value.replace(DATA_URI, ''));
    }

    const found = await (await loadPhotoFiles()).readPersonalPhotoBase64(kind, value);

    return found === null ? null : value;
  }
}
