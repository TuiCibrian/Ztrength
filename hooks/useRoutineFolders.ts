import { Q } from '@nozbe/watermelondb';
import { useEffect, useMemo, useState } from 'react';

import { database } from '@/database/database-instance';
import type RoutineFolder from '@/database/models/RoutineFolder';
import type WorkoutTemplate from '@/database/models/WorkoutTemplate';
import type { RoutineFolderAssignment, RoutineFolderInfo } from '@/utils/routineFolders';

export interface UseRoutineFoldersResult {
  folders: RoutineFolderInfo[];
  assignments: RoutineFolderAssignment[];
  isLoading: boolean;
}

export function useRoutineFolders(): UseRoutineFoldersResult {
  const [folders, setFolders] = useState<RoutineFolderInfo[]>([]);
  const [assignments, setAssignments] = useState<RoutineFolderAssignment[]>([]);
  const [foldersLoaded, setFoldersLoaded] = useState(false);
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false);

  useEffect(() => {
    const foldersSubscription = database
      .get<RoutineFolder>('routine_folders')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('order_index', Q.asc))
      .observeWithColumns(['name', 'order_index', 'updated_at'])
      .subscribe({
        next: (records) => {
          setFolders(
            records.map((folder) => ({
              id: folder.id,
              name: folder.name,
              orderIndex: folder.orderIndex,
            }))
          );
          setFoldersLoaded(true);
        },
        error: (error: Error) => {
          console.error('Error observing routine folders:', error);
          setFoldersLoaded(true);
        },
      });
    const assignmentsSubscription = database
      .get<WorkoutTemplate>('workout_templates')
      .query(Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['folder_id', 'folder_order', 'updated_at'])
      .subscribe({
        next: (records) => {
          setAssignments(
            records.map((template) => ({
              templateId: template.id,
              folderId: template.folderId,
              folderOrder: template.folderOrder,
            }))
          );
          setAssignmentsLoaded(true);
        },
        error: (error: Error) => {
          console.error('Error observing routine folder assignments:', error);
          setAssignmentsLoaded(true);
        },
      });

    return () => {
      foldersSubscription.unsubscribe();
      assignmentsSubscription.unsubscribe();
    };
  }, []);

  return useMemo(
    () => ({
      folders,
      assignments,
      isLoading: !foldersLoaded || !assignmentsLoaded,
    }),
    [assignments, assignmentsLoaded, folders, foldersLoaded]
  );
}
