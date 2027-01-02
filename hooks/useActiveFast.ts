import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type Fast from '@/database/models/Fast';
import { FastingService } from '@/database/services/FastingService';
import { subscribeFastingChanged } from '@/utils/fasting/events';
import { handleError } from '@/utils/handleError';

type ActiveFastState = {
  fast: Fast | null;
  isLoading: boolean;
  hasError: boolean;
};

export function useActiveFast(options: { visible?: boolean } = {}) {
  const visible = options.visible !== false;
  const [state, setState] = useState<ActiveFastState>({
    fast: null,
    isLoading: true,
    hasError: false,
  });
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    if (!visible) {
      return;
    }

    const request = ++requestRef.current;
    try {
      const fast = await FastingService.getActive();
      if (request === requestRef.current) {
        setState({ fast, isLoading: false, hasError: false });
      }
    } catch (error) {
      handleError(error, 'useActiveFast', { showSnackbar: false });
      if (request === requestRef.current) {
        setState({ fast: null, isLoading: false, hasError: true });
      }
    }
  }, [visible]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useEffect(() => {
    if (!visible) {
      return;
    }

    return subscribeFastingChanged(() => {
      void reload();
    });
  }, [reload, visible]);

  return {
    fast: visible ? state.fast : null,
    isLoading: visible ? state.isLoading : false,
    hasError: visible ? state.hasError : false,
    reload,
  };
}
