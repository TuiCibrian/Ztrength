import { type Model, Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import RoutineFolder from '@/database/models/RoutineFolder';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';

export type CreateRoutineFolderInput = {
  name: string;
  orderIndex?: number;
};

export type UpdateRoutineFolderInput = {
  name?: string;
  orderIndex?: number;
};

export type RoutineFolderAssignmentUpdate = {
  templateId: string;
  folderId: string | null;
  folderOrder: number;
};

export type RoutineFolderSnapshot = {
  id: string;
  name: string;
  orderIndex: number;
  templates: { templateId: string; folderOrder?: number }[];
};

function normalizeName(value: string): string {
  const name = value.trim();
  if (!name) {
    throw new Error('A routine folder needs a name');
  }

  return name;
}

function normalizeOrder(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.trunc(value);
}

const live = Q.where('deleted_at', Q.eq(null));

export class RoutineFolderService {
  static async list(): Promise<RoutineFolder[]> {
    return database
      .get<RoutineFolder>('routine_folders')
      .query(live, Q.sortBy('order_index', Q.asc), Q.sortBy('created_at', Q.asc))
      .fetch();
  }

  static async getPaginated(limit: number, offset: number): Promise<RoutineFolder[]> {
    const query = database
      .get<RoutineFolder>('routine_folders')
      .query(live, Q.sortBy('order_index', Q.asc), Q.sortBy('created_at', Q.asc));
    const paged = limit > 0 ? query.extend(Q.skip(offset), Q.take(limit)) : query;
    return paged.fetch();
  }

  static async getById(id: string): Promise<RoutineFolder | null> {
    try {
      const row = await database.get<RoutineFolder>('routine_folders').find(id);
      return row.deletedAt == null ? row : null;
    } catch {
      return null;
    }
  }

  static async create(input: CreateRoutineFolderInput): Promise<RoutineFolder> {
    const name = normalizeName(input.name);

    return database.write(async () => {
      const existing = await RoutineFolderService.list();
      const nextOrder =
        existing.reduce((largest, folder) => Math.max(largest, folder.orderIndex), -1) + 1;
      const now = Date.now();
      return database.get<RoutineFolder>('routine_folders').create((record) => {
        record.name = name;
        record.orderIndex = normalizeOrder(input.orderIndex, nextOrder);
        record.createdAt = now;
        record.updatedAt = now;
      });
    });
  }

  static async update(id: string, patch: UpdateRoutineFolderInput): Promise<RoutineFolder> {
    const name = patch.name === undefined ? undefined : normalizeName(patch.name);
    const orderIndex =
      patch.orderIndex === undefined || !Number.isFinite(patch.orderIndex)
        ? undefined
        : Math.trunc(patch.orderIndex);

    return database.write(async () => {
      const row = await RoutineFolderService.getById(id);
      if (!row) {
        throw new Error('Routine folder not found');
      }

      const now = Date.now();
      await row.update((record) => {
        if (name !== undefined) {
          record.name = name;
        }

        if (orderIndex !== undefined) {
          record.orderIndex = orderIndex;
        }

        record.updatedAt = now;
      });

      return row;
    });
  }

  static async delete(id: string): Promise<void> {
    await RoutineFolderService.deleteFolder(id);
  }

  static async deleteFolder(id: string): Promise<void> {
    await database.write(async (writer) => {
      const folder = await RoutineFolderService.getById(id);
      if (!folder) {
        return;
      }

      const templates = await database
        .get<WorkoutTemplate>('workout_templates')
        .query(Q.where('folder_id', id), live)
        .fetch();
      const now = Date.now();

      await writer.callWriter(() => folder.markAsDeleted());
      const deleteStamp = folder.deletedAt ?? now;
      if (templates.length > 0) {
        await database.batch(
          ...templates.map((template) =>
            template.prepareUpdate((record) => {
              record.folderId = undefined;
              record.folderOrder = undefined;
              record.updatedAt = deleteStamp;
            })
          )
        );
      }
    });
  }

  static async setTemplateFolder(
    templateId: string,
    folderId: string | null,
    folderOrder?: number
  ): Promise<WorkoutTemplate> {
    return database.write(async () => {
      if (folderId !== null) {
        const folder = await RoutineFolderService.getById(folderId);
        if (!folder) {
          throw new Error('Routine folder not found');
        }
      }

      let template: WorkoutTemplate | null = null;
      try {
        template = await database.get<WorkoutTemplate>('workout_templates').find(templateId);
      } catch {
        template = null;
      }

      if (!template || template.deletedAt != null) {
        throw new Error('Workout template not found');
      }

      const now = Date.now();
      await template.update((record) => {
        record.folderId = folderId ?? undefined;
        record.folderOrder =
          folderId !== null && folderOrder !== undefined && Number.isFinite(folderOrder)
            ? Math.trunc(folderOrder)
            : undefined;
        record.updatedAt = now;
      });

      return template;
    });
  }

  static async saveFolderLayout(updates: readonly RoutineFolderAssignmentUpdate[]): Promise<void> {
    const unique = new Map<string, RoutineFolderAssignmentUpdate>();
    for (const update of updates) {
      unique.set(update.templateId, update);
    }

    if (unique.size === 0) {
      return;
    }

    await database.write(async () => {
      const ids = [...unique.keys()];
      const templates = await database
        .get<WorkoutTemplate>('workout_templates')
        .query(Q.where('id', Q.oneOf(ids)), live)
        .fetch();
      const now = Date.now();
      const prepared = templates.flatMap((template) => {
        const update = unique.get(template.id);
        if (!update) {
          return [];
        }

        const folderOrder = Number.isFinite(update.folderOrder)
          ? Math.trunc(update.folderOrder)
          : 0;
        return [
          template.prepareUpdate((record) => {
            record.folderId = update.folderId ?? undefined;
            record.folderOrder = folderOrder;
            record.updatedAt = now;
          }),
        ];
      });

      if (prepared.length > 0) {
        await database.batch(...prepared);
      }
    });
  }

  static async saveFolderOrder(orderedFolderIds: readonly string[]): Promise<void> {
    await database.write(async () => {
      const folders = await RoutineFolderService.list();
      if (folders.length === 0) {
        return;
      }

      const byId = new Map(folders.map((folder) => [folder.id, folder]));
      const ordered = [...new Set(orderedFolderIds)].filter((id) => byId.has(id));
      const orderedSet = new Set(ordered);
      const remaining = folders
        .filter((folder) => !orderedSet.has(folder.id))
        .sort((left, right) => left.orderIndex - right.orderIndex)
        .map((folder) => folder.id);
      const finalOrder = [...ordered, ...remaining];
      const now = Date.now();

      await database.batch(
        ...finalOrder.map((id, index) => {
          const folder = byId.get(id)!;
          return folder.prepareUpdate((record) => {
            record.orderIndex = index;
            record.updatedAt = now;
          });
        })
      );
    });
  }

  static async getFolderSnapshot(id: string): Promise<RoutineFolderSnapshot | null> {
    const folder = await RoutineFolderService.getById(id);
    if (!folder) {
      return null;
    }

    const templates = await database
      .get<WorkoutTemplate>('workout_templates')
      .query(Q.where('folder_id', id), live)
      .fetch();

    return {
      id: folder.id,
      name: folder.name,
      orderIndex: folder.orderIndex,
      templates: templates.map((template) => ({
        templateId: template.id,
        folderOrder: template.folderOrder,
      })),
    };
  }

  static async restoreFolder(snapshot: RoutineFolderSnapshot): Promise<void> {
    await database.write(async () => {
      let folder: RoutineFolder | null = null;
      try {
        folder = await database.get<RoutineFolder>('routine_folders').find(snapshot.id);
      } catch {
        folder = null;
      }

      if (!folder) {
        throw new Error('Routine folder not found');
      }

      const now = Date.now();
      const deletedStamp = folder.deletedAt ?? null;
      const operations: Model[] = [
        folder.prepareUpdate((record) => {
          record.deletedAt = undefined;
          record.name = snapshot.name;
          record.orderIndex = snapshot.orderIndex;
          record.updatedAt = now;
        }),
      ];

      if (snapshot.templates.length > 0) {
        const savedOrder = new Map(
          snapshot.templates.map((template) => [template.templateId, template.folderOrder])
        );
        const templates = await database
          .get<WorkoutTemplate>('workout_templates')
          .query(Q.where('id', Q.oneOf(snapshot.templates.map((template) => template.templateId))))
          .fetch();
        for (const template of templates) {
          if (template.deletedAt != null || template.folderId || template.folderOrder != null) {
            continue;
          }

          if (
            deletedStamp != null &&
            typeof template.updatedAt === 'number' &&
            template.updatedAt > 0 &&
            template.updatedAt !== deletedStamp
          ) {
            continue;
          }

          const folderOrder = savedOrder.get(template.id);
          operations.push(
            template.prepareUpdate((record) => {
              record.folderId = snapshot.id;
              record.folderOrder = folderOrder;
              record.updatedAt = now;
            })
          );
        }
      }

      await database.batch(...operations);
    });
  }
}
