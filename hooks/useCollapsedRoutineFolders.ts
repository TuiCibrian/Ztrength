import { useCallback, useEffect, useState } from 'react';

import {
  loadCollapsedRoutineFolderIds,
  saveCollapsedRoutineFolderIds,
} from '@/utils/routineFolderCollapse';

export type UseCollapsedRoutineFoldersResult = {
  collapsedIds: readonly string[];
  toggleFolder: (folderId: string) => void;
  setFolderCollapsed: (folderId: string, collapsed: boolean) => void;
};

export function useCollapsedRoutineFolders(): UseCollapsedRoutineFoldersResult {
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void loadCollapsedRoutineFolderIds().then((ids) => {
      if (!cancelled) {
        setCollapsedIds(ids);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggleFolder = useCallback((folderId: string) => {
    setCollapsedIds((current) => {
      const next = current.includes(folderId)
        ? current.filter((id) => id !== folderId)
        : [...current, folderId];
      void saveCollapsedRoutineFolderIds(next);
      return next;
    });
  }, []);

  const setFolderCollapsed = useCallback((folderId: string, collapsed: boolean) => {
    setCollapsedIds((current) => {
      const has = current.includes(folderId);
      if (has === collapsed) {
        return current;
      }

      const next = collapsed ? [...current, folderId] : current.filter((id) => id !== folderId);
      void saveCollapsedRoutineFolderIds(next);
      return next;
    });
  }, []);

  return { collapsedIds, toggleFolder, setFolderCollapsed };
}
