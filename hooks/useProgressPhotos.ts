import { useEffect, useState } from 'react';

import { ProgressPhotoService } from '@/database/services/ProgressPhotoService';
import { personalPhotoUri } from '@/utils/personalPhotoFiles';

export type ProgressPhotoItem = { id: string; date: number; uri: string };

export function useProgressPhotos(): { photos: ProgressPhotoItem[]; isLoading: boolean } {
  const [state, setState] = useState<{ photos: ProgressPhotoItem[]; isLoading: boolean }>({
    photos: [],
    isLoading: true,
  });

  useEffect(() => {
    const subscription = ProgressPhotoService.photosQuery()
      .observeWithColumns(['date', 'photo', 'deleted_at', 'updated_at'])
      .subscribe({
        next: (records) => {
          const photos = records.flatMap((record) => {
            const uri = record.deletedAt ? null : personalPhotoUri('progress', record.photo);

            return uri ? [{ id: record.id, date: record.date, uri }] : [];
          });
          setState({ photos, isLoading: false });
        },
        error: (error: Error) => {
          console.error('Error observing progress photos:', error);
          setState({ photos: [], isLoading: false });
        },
      });

    return () => subscription.unsubscribe();
  }, []);

  return state;
}
