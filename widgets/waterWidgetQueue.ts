import { Directory, File } from 'expo-file-system';

import { database } from '@/database/database-instance';
import WaterLog from '@/database/models/WaterLog';
import { WaterContainerService } from '@/database/services/WaterContainerService';
import { createGeneration } from '@/utils/generation';
import { getTimezoneAt } from '@/utils/timezone';
import { BUILT_IN_CONTAINER_IDS, waterRules } from '@/utils/water/rules';

export const WATER_WIDGET_TAPS_DIRECTORY = 'water-taps';

export type WaterWidgetTap = {
  id: string;
  loggedAt: number;
};

const TAP_ID = /^[A-Za-z0-9_-]{1,64}$/;
const generation = createGeneration();
let activeDrain: Promise<number> | null = null;

export function parseWaterWidgetTap(raw: string): WaterWidgetTap | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const { id, loggedAt } = parsed as Record<string, unknown>;
  if (typeof id !== 'string' || !TAP_ID.test(id)) {
    return null;
  }

  if (typeof loggedAt !== 'number' || !Number.isFinite(loggedAt) || loggedAt < 0) {
    return null;
  }

  return { id, loggedAt: Math.trunc(loggedAt) };
}

function deleteFileQuietly(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

async function storeWaterWidgetTap(tap: WaterWidgetTap): Promise<void> {
  const logId = `water-widget-${tap.id}`;
  await database.write(async () => {
    let existing: WaterLog | null = null;
    try {
      existing = await database.get<WaterLog>('water_logs').find(logId);
    } catch {
      existing = null;
    }

    if (existing) {
      return;
    }

    const container = await WaterContainerService.getById(BUILT_IN_CONTAINER_IDS.glass);
    const fallback = waterRules.builtInContainers.find(({ key }) => key === 'glass');
    const amountMl = container?.amountMl ?? fallback?.amountMl;
    const drawing = container?.drawing ?? fallback?.drawing;
    if (amountMl === undefined || drawing === undefined) {
      return;
    }

    const now = Date.now();
    await database.get<WaterLog>('water_logs').create((record) => {
      record._raw.id = logId;
      record.amountMl = amountMl;
      record.loggedAt = tap.loggedAt;
      record.timezone = getTimezoneAt(tap.loggedAt);
      record.containerName = container?.name ?? null;
      record.containerDrawing = drawing;
      record.createdAt = now;
      record.updatedAt = now;
    });
  });
}

export function drainWaterWidgetQueue(root: string): Promise<number> {
  if (!root) {
    return Promise.resolve(0);
  }

  if (activeDrain) {
    return activeDrain;
  }

  const token = generation.current();
  const run = async (): Promise<number> => {
    const seen = new Set<string>();
    let stored = 0;

    while (generation.isCurrent(token)) {
      const directory = new Directory(root, WATER_WIDGET_TAPS_DIRECTORY);
      if (!directory.exists) {
        break;
      }

      const files = directory
        .list()
        .filter(
          (entry): entry is File =>
            entry instanceof File && entry.name.endsWith('.json') && !seen.has(entry.name)
        )
        .sort((left, right) => left.name.localeCompare(right.name));
      if (files.length === 0) {
        break;
      }

      const batch: { file: File; tap: WaterWidgetTap }[] = [];
      for (const file of files) {
        seen.add(file.name);
        if (!generation.isCurrent(token)) {
          return stored;
        }

        let raw: string;
        try {
          raw = await file.text();
        } catch {
          continue;
        }

        const tap = parseWaterWidgetTap(raw);
        if (!tap) {
          deleteFileQuietly(file);
          continue;
        }

        batch.push({ file, tap });
      }

      batch.sort(
        (left, right) =>
          left.tap.loggedAt - right.tap.loggedAt || left.tap.id.localeCompare(right.tap.id)
      );

      for (const { file, tap } of batch) {
        if (!generation.isCurrent(token)) {
          return stored;
        }

        await storeWaterWidgetTap(tap);
        stored += 1;
        deleteFileQuietly(file);
      }
    }

    return stored;
  };

  let promise: Promise<number>;
  promise = run().finally(() => {
    if (activeDrain === promise) {
      activeDrain = null;
    }
  });
  activeDrain = promise;
  return promise;
}

export function clearWaterWidgetQueue(root: string): void {
  generation.invalidate();
  if (!root) {
    return;
  }

  try {
    const directory = new Directory(root, WATER_WIDGET_TAPS_DIRECTORY);
    if (directory.exists) {
      directory.delete();
    }
  } catch {}
}
