import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseCollapsedFolderIds } from '@/utils/routineFolders';

export const COLLAPSED_ROUTINE_FOLDERS_KEY = 'routine_folder_collapsed_v1';

export async function loadCollapsedRoutineFolderIds(): Promise<string[]> {
  try {
    const stored = await AsyncStorage.getItem(COLLAPSED_ROUTINE_FOLDERS_KEY);
    return parseCollapsedFolderIds(stored);
  } catch {
    return [];
  }
}

export async function saveCollapsedRoutineFolderIds(ids: readonly string[]): Promise<void> {
  try {
    const normalized = [...new Set(ids)].sort();
    await AsyncStorage.setItem(COLLAPSED_ROUTINE_FOLDERS_KEY, JSON.stringify(normalized));
  } catch {
    return;
  }
}
