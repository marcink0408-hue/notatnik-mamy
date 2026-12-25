import { useEffect, useState, useCallback } from "react";
import { dbService } from "@/services/database";

import type { DbRecord } from "@/models";

export function useRealtime<T>(collection: string): { data: T[]; loading: boolean; error: string | null } {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const subscribe = useCallback(() => {
    setLoading(true);
    const unsub = dbService.subscribe(collection as any, ((records: DbRecord[]) => {
      setData(records as unknown as T[]);
      setLoading(false);
      setError(null);
    }) as any);
    return unsub;
  }, [collection]);

  useEffect(() => {
    const unsub = subscribe();
    return () => unsub();
  }, [subscribe]);

  return { data, loading, error };
}