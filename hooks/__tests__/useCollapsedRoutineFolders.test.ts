/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useCollapsedRoutineFolders } from '@/hooks/useCollapsedRoutineFolders';
import {
  loadCollapsedRoutineFolderIds,
  saveCollapsedRoutineFolderIds,
} from '@/utils/routineFolderCollapse';

jest.mock('@/utils/routineFolderCollapse', () => ({
  loadCollapsedRoutineFolderIds: jest.fn(),
  saveCollapsedRoutineFolderIds: jest.fn(async () => undefined),
}));

describe('useCollapsedRoutineFolders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(loadCollapsedRoutineFolderIds).mockResolvedValue(['saved']);
  });

  it('loads remembered collapsed folders and toggles them with saving', async () => {
    const { result } = renderHook(() => useCollapsedRoutineFolders());

    await waitFor(() => expect(result.current.collapsedIds).toEqual(['saved']));

    act(() => result.current.toggleFolder('saved'));
    expect(result.current.collapsedIds).toEqual([]);
    expect(saveCollapsedRoutineFolderIds).toHaveBeenLastCalledWith([]);

    act(() => result.current.toggleFolder('other'));
    expect(result.current.collapsedIds).toEqual(['other']);
    expect(saveCollapsedRoutineFolderIds).toHaveBeenLastCalledWith(['other']);
  });

  it('sets a folder collapsed or open and saves only when it changes', async () => {
    const { result } = renderHook(() => useCollapsedRoutineFolders());
    await waitFor(() => expect(result.current.collapsedIds).toEqual(['saved']));

    act(() => result.current.setFolderCollapsed('saved', true));
    expect(saveCollapsedRoutineFolderIds).not.toHaveBeenCalled();

    act(() => result.current.setFolderCollapsed('saved', false));
    expect(result.current.collapsedIds).toEqual([]);
    expect(saveCollapsedRoutineFolderIds).toHaveBeenCalledWith([]);

    act(() => result.current.setFolderCollapsed('fresh', true));
    expect(result.current.collapsedIds).toEqual(['fresh']);
    expect(saveCollapsedRoutineFolderIds).toHaveBeenLastCalledWith(['fresh']);
  });

  it('ignores a stored result that resolves after unmount', async () => {
    let resolveLoad: (ids: string[]) => void = () => {};
    jest.mocked(loadCollapsedRoutineFolderIds).mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve;
      })
    );
    const { result, unmount } = renderHook(() => useCollapsedRoutineFolders());
    unmount();
    await act(async () => {
      resolveLoad(['late']);
    });
    expect(result.current.collapsedIds).toEqual([]);
  });
});
