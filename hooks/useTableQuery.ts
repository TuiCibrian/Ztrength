import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';

import { database } from '@/database/database-instance';
import { handleError } from '@/utils/handleError';

type TableQueryOptions<T> = {
  tables: readonly string[];
  load: () => Promise<T>;
  empty: T;
  scope: string;
  key?: string;
  enabled?: boolean;
  debounceMs?: number;
};

export type TableQueryResult<T> = {
  data: T;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
};

export function useTableQuery<T>({
  tables,
  load,
  empty,
  scope,
  key = '',
  enabled = true,
  debounceMs = 0,
}: TableQueryOptions<T>): TableQueryResult<T> {
  const [data, setData] = useState<T>(empty);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const requestRef = useRef(0);
  const tablesKey = tables.join('|');
  const read = useEffectEvent(async (isNewest: () => boolean) => {
    try {
      const next = await load();
      if (isNewest()) {
        setData(next);
        setFailed(false);
      }
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });
      if (isNewest()) {
        setData(empty);
        setFailed(true);
      }
    } finally {
      if (isNewest()) {
        setIsLoading(false);
      }
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = (delayMs: number) => {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        timer = undefined;
        const request = ++requestRef.current;
        void read(() => !cancelled && request === requestRef.current);
      }, delayMs);
    };

    schedule(0);
    const subscription = database
      .withChangesForTables(tablesKey.split('|'))
      .subscribe(() => schedule(debounceMs));

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [enabled, key, tablesKey, debounceMs, revision]);

  const retry = useCallback(() => {
    setFailed(false);
    setIsLoading(true);
    setRevision((value) => value + 1);
  }, []);

  if (!enabled) {
    return { data: empty, isLoading: false, failed: false, retry };
  }

  return { data, isLoading, failed, retry };
}
