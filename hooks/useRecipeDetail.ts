import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { loadRecipeDetail, type RecipeDetailData } from '@/services/recipeDetailLoad';
import { handleError } from '@/utils/handleError';

export type RecipeDetailState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; data: RecipeDetailData };

export function useRecipeDetail(mealId: string | undefined) {
  const [state, setState] = useState<RecipeDetailState>({ status: 'loading' });
  const request = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++request.current;
    if (!mealId) {
      setState({ status: 'missing' });

      return;
    }

    try {
      const data = await loadRecipeDetail(mealId);
      if (sequence !== request.current) {
        return;
      }

      setState(data ? { status: 'ready', data } : { status: 'missing' });
    } catch (error) {
      if (sequence !== request.current) {
        return;
      }

      handleError(error, 'useRecipeDetail.load', { showSnackbar: false });
      setState({ status: 'error' });
    }
  }, [mealId]);

  const focusLoad = useCallback(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      focusLoad();

      return () => {
        request.current += 1;
      };
    }, [focusLoad])
  );

  return { state, reload: focusLoad };
}
