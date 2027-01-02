/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';
import { act } from 'react';
import { Subject } from 'rxjs';

import { database } from '@/database/database-instance';
import { useRoutineFolders } from '@/hooks/useRoutineFolders';

jest.mock('@/database/database-instance', () => ({
  database: { get: jest.fn() },
}));

function observableQuery(subject: Subject<any[]>) {
  const observe = jest.fn();
  const observeWithColumns = jest.fn().mockReturnValue({
    subscribe: (observer: any) => subject.subscribe(observer),
  });
  return { observe, observeWithColumns };
}

type FolderRow = { id: string; name: string; orderIndex: number };
type TemplateRow = {
  id: string;
  folderId?: string;
  folderOrder?: number;
};

describe('useRoutineFolders', () => {
  const foldersSubject = new Subject<FolderRow[]>();
  const templatesSubject = new Subject<TemplateRow[]>();
  const foldersQuery = observableQuery(foldersSubject);
  const templatesQuery = observableQuery(templatesSubject);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(database.get).mockImplementation((table: string) => {
      if (table === 'routine_folders') {
        return { query: () => foldersQuery } as never;
      }

      return { query: () => templatesQuery } as never;
    });
  });

  it('observes mutable columns on folders and folder fields on templates', () => {
    const { unmount } = renderHook(() => useRoutineFolders());

    expect(foldersQuery.observeWithColumns).toHaveBeenCalledWith([
      'name',
      'order_index',
      'updated_at',
    ]);
    expect(templatesQuery.observeWithColumns).toHaveBeenCalledWith([
      'folder_id',
      'folder_order',
      'updated_at',
    ]);
    expect(foldersQuery.observe).not.toHaveBeenCalled();
    expect(templatesQuery.observe).not.toHaveBeenCalled();
    unmount();
  });

  it('waits for both subscriptions and repaints folder renames and moves', async () => {
    const { result, unmount } = renderHook(() => useRoutineFolders());

    act(() => foldersSubject.next([{ id: 'f1', name: 'Winter', orderIndex: 0 }]));
    expect(result.current.isLoading).toBe(true);
    act(() => templatesSubject.next([{ id: 't1', folderId: 'f1', folderOrder: 2 }]));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.folders).toEqual([{ id: 'f1', name: 'Winter', orderIndex: 0 }]);
    expect(result.current.assignments).toEqual([
      { templateId: 't1', folderId: 'f1', folderOrder: 2 },
    ]);

    act(() => foldersSubject.next([{ id: 'f1', name: 'Home', orderIndex: 1 }]));
    await waitFor(() => expect(result.current.folders[0].name).toBe('Home'));
    act(() => templatesSubject.next([{ id: 't1', folderId: undefined, folderOrder: undefined }]));
    await waitFor(() => expect(result.current.assignments[0].folderId).toBeUndefined());
    unmount();
  });

  it('stops loading and keeps empty lists when a subscription fails', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { result, unmount } = renderHook(() => useRoutineFolders());

    act(() => {
      foldersSubject.error(new Error('folders failed'));
      templatesSubject.error(new Error('templates failed'));
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.folders).toEqual([]);
    expect(result.current.assignments).toEqual([]);
    error.mockRestore();
    unmount();
  });
});
