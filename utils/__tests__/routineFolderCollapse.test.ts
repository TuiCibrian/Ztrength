import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  COLLAPSED_ROUTINE_FOLDERS_KEY,
  loadCollapsedRoutineFolderIds,
  saveCollapsedRoutineFolderIds,
} from '@/utils/routineFolderCollapse';

describe('routine folder collapse storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('round-trips collapsed folder ids sorted and without duplicates', async () => {
    await saveCollapsedRoutineFolderIds(['b', 'a', 'b']);

    expect(await AsyncStorage.getItem(COLLAPSED_ROUTINE_FOLDERS_KEY)).toBe('["a","b"]');
    expect(await loadCollapsedRoutineFolderIds()).toEqual(['a', 'b']);
  });

  it('returns an empty list for broken stored data and storage errors', async () => {
    await AsyncStorage.setItem(COLLAPSED_ROUTINE_FOLDERS_KEY, '{broken');
    expect(await loadCollapsedRoutineFolderIds()).toEqual([]);

    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disk'));
    expect(await loadCollapsedRoutineFolderIds()).toEqual([]);
  });

  it('swallows a failed write', async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('disk'));

    await expect(saveCollapsedRoutineFolderIds(['a'])).resolves.toBeUndefined();
  });
});
