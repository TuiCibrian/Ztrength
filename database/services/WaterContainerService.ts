import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import WaterContainer from '@/database/models/WaterContainer';
import { truncateCodePoints } from '@/utils/truncateCodePoints';
import {
  BUILT_IN_CONTAINER_IDS,
  builtInContainerId,
  type BuiltInContainerKey,
  builtInKeyFromContainerId,
  type ContainerDrawing,
  isContainerDrawing,
  waterRules,
} from '@/utils/water/rules';

export type WaterContainerInfo = {
  id: string;
  builtinKey: BuiltInContainerKey | null;
  name: string | null;
  drawing: ContainerDrawing;
  amountMl: number;
  order: number;
};

export type CreateWaterContainerInput = {
  name: string;
  drawing: ContainerDrawing;
  amountMl: number;
  order?: number;
};

export type UpdateWaterContainerInput = {
  name?: string | null;
  drawing?: ContainerDrawing;
  amountMl?: number;
  order?: number;
};

function normalizeAmountMl(value: number): number {
  const { minAmountMl, maxAmountMl } = waterRules.containers;
  if (!Number.isFinite(value)) {
    throw new Error('Invalid container amount');
  }

  const amount = Math.round(value);
  if (amount < minAmountMl || amount > maxAmountMl) {
    throw new Error('Invalid container amount');
  }

  return amount;
}

function normalizeCustomName(value: string): string {
  const name = truncateCodePoints(value.trim(), waterRules.containers.maxNameLength);
  if (!name) {
    throw new Error('A custom container needs a name');
  }

  return name;
}

function normalizeBuiltInName(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }

  const name = truncateCodePoints(value.trim(), waterRules.containers.maxNameLength);
  return name || null;
}

function assertDrawing(value: unknown): ContainerDrawing {
  if (!isContainerDrawing(value)) {
    throw new Error('Invalid container drawing');
  }

  return value;
}

function normalizeOrder(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Invalid container order');
  }

  return Math.trunc(value);
}

function builtInEntry(key: BuiltInContainerKey) {
  const entry = waterRules.builtInContainers.find((candidate) => candidate.key === key);
  if (!entry) {
    throw new Error('Unknown built-in container');
  }

  return entry;
}

function builtInOrder(key: BuiltInContainerKey): number {
  return waterRules.builtInContainers.findIndex((candidate) => candidate.key === key);
}

function toInfo(row: WaterContainer, builtinKey: BuiltInContainerKey | null): WaterContainerInfo {
  return {
    id: row.id,
    builtinKey,
    name: row.name ?? null,
    drawing: row.drawing,
    amountMl: row.amountMl,
    order: row.orderIndex,
  };
}

function defaultBuiltInInfo(key: BuiltInContainerKey, order?: number): WaterContainerInfo {
  const entry = builtInEntry(key);
  return {
    id: BUILT_IN_CONTAINER_IDS[key],
    builtinKey: key,
    name: null,
    drawing: entry.drawing,
    amountMl: entry.amountMl,
    order: order ?? builtInOrder(key),
  };
}

function resolveId(id: string): string {
  return isContainerDrawing(id) ? builtInContainerId(id) : id;
}

export class WaterContainerService {
  static resolveId(id: string): string {
    return resolveId(id);
  }

  static async list(): Promise<WaterContainerInfo[]> {
    const rows = await database
      .get<WaterContainer>('water_containers')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const builtIns = waterRules.builtInContainers.map((entry, index) => {
      const row = rowById.get(BUILT_IN_CONTAINER_IDS[entry.key]);
      return {
        info: row ? toInfo(row, entry.key) : defaultBuiltInInfo(entry.key, index),
        rank: index,
      };
    });
    const custom = rows
      .filter((row) => builtInKeyFromContainerId(row.id) === null)
      .map((row) => ({ info: toInfo(row, null), rank: Number.MAX_SAFE_INTEGER }));

    return [...builtIns, ...custom]
      .sort(
        (left, right) =>
          left.info.order - right.info.order ||
          left.rank - right.rank ||
          left.info.id.localeCompare(right.info.id)
      )
      .map(({ info }) => info);
  }

  static async getById(id: string): Promise<WaterContainerInfo | null> {
    const resolved = resolveId(id);
    return (
      (await WaterContainerService.list()).find((container) => container.id === resolved) ?? null
    );
  }

  static async create(input: CreateWaterContainerInput): Promise<WaterContainerInfo> {
    const name = normalizeCustomName(input.name);
    const drawing = assertDrawing(input.drawing);
    const amountMl = normalizeAmountMl(input.amountMl);
    const order = input.order === undefined ? undefined : normalizeOrder(input.order);

    return database.write(async () => {
      const live = await database
        .get<WaterContainer>('water_containers')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetch();
      const customCount = live.filter((row) => builtInKeyFromContainerId(row.id) === null).length;
      if (customCount >= waterRules.containers.maxCustom) {
        throw new Error('Too many custom containers');
      }

      const nextOrder = Math.max(
        waterRules.builtInContainers.length,
        ...live.map((row) => row.orderIndex + 1)
      );
      const now = Date.now();
      const row = await database.get<WaterContainer>('water_containers').create((record) => {
        record.name = name;
        record.drawing = drawing;
        record.amountMl = amountMl;
        record.orderIndex = order ?? nextOrder;
        record.createdAt = now;
        record.updatedAt = now;
      });

      return toInfo(row, null);
    });
  }

  static async update(id: string, patch: UpdateWaterContainerInput): Promise<WaterContainerInfo> {
    const resolvedId = resolveId(id);
    const builtinKey = builtInKeyFromContainerId(resolvedId);
    let nextName: string | null | undefined;
    if (patch.name !== undefined) {
      nextName = builtinKey
        ? normalizeBuiltInName(patch.name)
        : normalizeCustomName(patch.name ?? '');
    }

    const nextDrawing = patch.drawing === undefined ? undefined : assertDrawing(patch.drawing);
    const nextAmount = patch.amountMl === undefined ? undefined : normalizeAmountMl(patch.amountMl);
    const nextOrder = patch.order === undefined ? undefined : normalizeOrder(patch.order);

    return database.write(async () => {
      let row: WaterContainer | null = null;
      try {
        row = await database.get<WaterContainer>('water_containers').find(resolvedId);
      } catch {
        row = null;
      }

      const now = Date.now();
      if (builtinKey) {
        if (row) {
          const defaults = defaultBuiltInInfo(builtinKey);
          const reset = Boolean(row.deletedAt);
          await row.update((record) => {
            if (nextName !== undefined) {
              record.name = nextName;
            } else if (reset) {
              record.name = defaults.name;
            }

            if (nextDrawing !== undefined) {
              record.drawing = nextDrawing;
            } else if (reset) {
              record.drawing = defaults.drawing;
            }

            if (nextAmount !== undefined) {
              record.amountMl = nextAmount;
            } else if (reset) {
              record.amountMl = defaults.amountMl;
            }

            if (nextOrder !== undefined) {
              record.orderIndex = nextOrder;
            } else if (reset) {
              record.orderIndex = defaults.order;
            }

            record.deletedAt = undefined;
            record.updatedAt = now;
          });

          return toInfo(row, builtinKey);
        }

        const defaults = defaultBuiltInInfo(builtinKey);
        const created = await database.get<WaterContainer>('water_containers').create((record) => {
          record._raw.id = resolvedId;
          record.name = nextName === undefined ? defaults.name : nextName;
          record.drawing = nextDrawing ?? defaults.drawing;
          record.amountMl = nextAmount ?? defaults.amountMl;
          record.orderIndex = nextOrder ?? defaults.order;
          record.createdAt = now;
          record.updatedAt = now;
        });

        return toInfo(created, builtinKey);
      }

      if (!row || row.deletedAt) {
        throw new Error('Container not found');
      }

      await row.update((record) => {
        if (nextName !== undefined) {
          record.name = nextName;
        }

        if (nextDrawing !== undefined) {
          record.drawing = nextDrawing;
        }

        if (nextAmount !== undefined) {
          record.amountMl = nextAmount;
        }

        if (nextOrder !== undefined) {
          record.orderIndex = nextOrder;
        }

        record.updatedAt = now;
      });

      return toInfo(row, null);
    });
  }

  static async delete(id: string): Promise<void> {
    const resolvedId = resolveId(id);
    if (builtInKeyFromContainerId(resolvedId)) {
      throw new Error('Built-in containers are reset, not deleted');
    }

    await database.write(async (writer) => {
      let row: WaterContainer | null = null;
      try {
        row = await database.get<WaterContainer>('water_containers').find(resolvedId);
      } catch {
        return;
      }

      if (!row || row.deletedAt) {
        return;
      }

      await writer.callWriter(() => row!.markAsDeleted());
    });
  }

  static async reset(id: string): Promise<WaterContainerInfo> {
    const resolvedId = resolveId(id);
    const builtinKey = builtInKeyFromContainerId(resolvedId);
    if (!builtinKey) {
      throw new Error('Only built-in containers can be reset');
    }

    await database.write(async (writer) => {
      let row: WaterContainer | null = null;
      try {
        row = await database.get<WaterContainer>('water_containers').find(resolvedId);
      } catch {
        return;
      }

      if (!row || row.deletedAt) {
        return;
      }

      await writer.callWriter(() => row!.markAsDeleted());
    });

    return defaultBuiltInInfo(builtinKey);
  }
}
