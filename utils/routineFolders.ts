export const NO_FOLDER_KEY = '__no_folder__';

export type RoutineFolderInfo = {
  id: string;
  name: string;
  orderIndex: number;
};

export type RoutineFolderAssignment = {
  templateId: string;
  folderId?: string;
  folderOrder?: number;
};

export type RoutineFolderTemplate = {
  id: string;
  folderId?: string;
  folderOrder?: number;
};

export type RoutineFolderSection<T extends RoutineFolderTemplate = RoutineFolderTemplate> = {
  folder: RoutineFolderInfo;
  templates: T[];
};

export type FolderAssignmentUpdate = {
  templateId: string;
  folderId: string | null;
  folderOrder: number;
};

export type DropSectionGeometry = {
  key: string;
  folderId: string | null;
  top: number;
  height: number;
  collapsed: boolean;
  rows: { id: string; top: number; height: number }[];
};

export type RoutineDropTarget = {
  folderId: string | null;
  index: number;
};

export type FolderDropGeometry = {
  id: string;
  top: number;
  height: number;
};

export function orderFolderTemplates<T extends RoutineFolderTemplate>(
  templates: readonly T[]
): T[] {
  return templates
    .map((template, index) => ({ template, index }))
    .sort((left, right) => {
      const leftOrder = left.template.folderOrder;
      const rightOrder = right.template.folderOrder;
      if (leftOrder !== undefined && rightOrder !== undefined && leftOrder !== rightOrder) {
        return leftOrder - rightOrder;
      }

      if (leftOrder !== undefined && rightOrder === undefined) {
        return -1;
      }

      if (leftOrder === undefined && rightOrder !== undefined) {
        return 1;
      }

      return left.index - right.index;
    })
    .map(({ template }) => template);
}

export function groupTemplatesByFolder<T extends RoutineFolderTemplate>(
  folders: readonly RoutineFolderInfo[],
  templates: readonly T[]
): { sections: RoutineFolderSection<T>[]; unfiled: T[] } {
  const orderedFolders = folders
    .map((folder, index) => ({ folder, index }))
    .sort(
      (left, right) => left.folder.orderIndex - right.folder.orderIndex || left.index - right.index
    )
    .map(({ folder }) => folder);
  const folderIds = new Set(orderedFolders.map((folder) => folder.id));
  const byFolder = new Map<string, T[]>();
  const unfiled: T[] = [];

  for (const template of templates) {
    if (template.folderId && folderIds.has(template.folderId)) {
      const current = byFolder.get(template.folderId) ?? [];
      current.push(template);
      byFolder.set(template.folderId, current);
    } else {
      unfiled.push(template);
    }
  }

  return {
    sections: orderedFolders.map((folder) => ({
      folder,
      templates: orderFolderTemplates(byFolder.get(folder.id) ?? []),
    })),
    unfiled: orderFolderTemplates(unfiled),
  };
}

export function routineIdsInFolder(
  folders: readonly RoutineFolderInfo[],
  templates: readonly RoutineFolderTemplate[],
  folderId: string | null,
  excludeId?: string
): string[] {
  const { sections, unfiled } = groupTemplatesByFolder(folders, templates);
  const list =
    folderId === null
      ? unfiled
      : (sections.find((section) => section.folder.id === folderId)?.templates ?? []);
  return list.map((template) => template.id).filter((id) => id !== excludeId);
}

export function computeRoutineMove(
  folders: readonly RoutineFolderInfo[],
  templates: readonly RoutineFolderTemplate[],
  templateId: string,
  targetFolderId: string | null,
  targetIndex: number
): FolderAssignmentUpdate[] {
  const current = templates.find((template) => template.id === templateId);
  if (!current) {
    return [];
  }

  const folderIds = new Set(folders.map((folder) => folder.id));
  const { sections, unfiled } = groupTemplatesByFolder(folders, templates);
  const lists = new Map<string | null, RoutineFolderTemplate[]>();
  for (const section of sections) {
    lists.set(section.folder.id, [...section.templates]);
  }

  lists.set(null, [...unfiled]);

  const sourceKey = current.folderId && folderIds.has(current.folderId) ? current.folderId : null;
  const targetKey =
    targetFolderId !== null && folderIds.has(targetFolderId) ? targetFolderId : null;
  const sourceList = lists.get(sourceKey) ?? [];
  const sourceIndex = sourceList.findIndex((template) => template.id === templateId);
  if (sourceIndex < 0) {
    return [];
  }

  sourceList.splice(sourceIndex, 1);
  lists.set(sourceKey, sourceList);

  const targetList = lists.get(targetKey) ?? [];
  const boundedIndex = Math.max(
    0,
    Math.min(
      targetList.length,
      Number.isFinite(targetIndex) ? Math.trunc(targetIndex) : targetList.length
    )
  );
  targetList.splice(boundedIndex, 0, current);
  lists.set(targetKey, targetList);

  const affectedKeys = sourceKey === targetKey ? [targetKey] : [sourceKey, targetKey];
  const updates: FolderAssignmentUpdate[] = [];
  for (const key of affectedKeys) {
    const list = lists.get(key) ?? [];
    list.forEach((template, index) => {
      updates.push({ templateId: template.id, folderId: key, folderOrder: index });
    });
  }

  return updates;
}

export function computeFolderMove(
  folders: readonly RoutineFolderInfo[],
  folderId: string,
  targetIndex: number
): string[] {
  const ordered = folders
    .map((folder, index) => ({ folder, index }))
    .sort(
      (left, right) => left.folder.orderIndex - right.folder.orderIndex || left.index - right.index
    )
    .map(({ folder }) => folder.id);
  const from = ordered.indexOf(folderId);
  if (from < 0) {
    return ordered;
  }

  const [moved] = ordered.splice(from, 1);
  const bounded = Math.max(
    0,
    Math.min(
      ordered.length,
      Number.isFinite(targetIndex) ? Math.trunc(targetIndex) : ordered.length
    )
  );
  ordered.splice(bounded, 0, moved);
  return ordered;
}

export function anchorIndexInTargetFolder(
  fullTargetIds: readonly string[],
  visibleTargetIds: readonly string[],
  draggedId: string,
  visibleIndex: number
): number {
  const full = fullTargetIds.filter((id) => id !== draggedId);
  const visible = visibleTargetIds.filter((id) => id !== draggedId);
  const anchor = visible[visibleIndex];
  if (!anchor) {
    return full.length;
  }

  const index = full.indexOf(anchor);
  return index < 0 ? full.length : index;
}

function closestSection(
  geometry: readonly DropSectionGeometry[],
  pointerY: number
): DropSectionGeometry | null {
  if (geometry.length === 0) {
    return null;
  }

  let best = geometry[0];
  let bestDistance = Infinity;
  for (const section of geometry) {
    const bottom = section.top + section.height;
    let distance = 0;
    if (pointerY < section.top) {
      distance = section.top - pointerY;
    } else if (pointerY > bottom) {
      distance = pointerY - bottom;
    }

    if (distance < bestDistance) {
      bestDistance = distance;
      best = section;
    }
  }

  return best;
}

export type RoutineDropLinePlacement =
  { kind: 'before'; templateId: string } | { kind: 'after' } | null;

export function routineDropLinePlacement(
  visibleIds: readonly string[],
  draggedId: string | null | undefined,
  dropIndex: number
): RoutineDropLinePlacement {
  if (dropIndex < 0) {
    return null;
  }

  const remaining = draggedId ? visibleIds.filter((id) => id !== draggedId) : visibleIds;
  const anchor = remaining[dropIndex];
  return anchor ? { kind: 'before', templateId: anchor } : { kind: 'after' };
}

export function resolveRoutineDropTarget(
  geometry: readonly DropSectionGeometry[],
  pointerY: number,
  draggedId: string
): RoutineDropTarget | null {
  const section = closestSection(geometry, pointerY);
  if (!section) {
    return null;
  }

  const remaining = section.rows.filter((row) => row.id !== draggedId);
  if (section.collapsed || remaining.length === 0) {
    return { folderId: section.folderId, index: remaining.length };
  }

  const sorted = [...remaining].sort((left, right) => left.top - right.top);
  let index = 0;
  for (const row of sorted) {
    if (pointerY > row.top + row.height / 2) {
      index += 1;
    }
  }

  return { folderId: section.folderId, index };
}

export function resolveFolderDropIndex(
  geometry: readonly FolderDropGeometry[],
  pointerY: number,
  draggedFolderId: string
): number {
  const remaining = geometry.filter((folder) => folder.id !== draggedFolderId);
  let index = 0;
  for (const folder of remaining) {
    if (pointerY > folder.top + folder.height / 2) {
      index += 1;
    }
  }

  return index;
}

export function parseCollapsedFolderIds(raw: string | null): string[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return [...new Set(parsed.filter((value): value is string => typeof value === 'string'))];
  } catch {
    return [];
  }
}
