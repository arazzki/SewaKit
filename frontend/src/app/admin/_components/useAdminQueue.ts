"use client";

import { useCallback, useEffect, useState } from "react";
import { toApiError, type ApiError } from "@/lib/api";
import type { QueuePage } from "@/lib/admin";

/** Antrean admin per halaman. `fetchPage` harus fungsi yang tetap, bukan dibuat ulang tiap render. */
export function useAdminQueue<T>(fetchPage: (page: number) => Promise<QueuePage<T>>) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<QueuePage<T> | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let isStale = false;
    fetchPage(page)
      .then((data) => {
        if (isStale) return;
        // Baris terakhir di halaman ini baru saja selesai diproses.
        if (data.data.length === 0 && page > 1) {
          setPage(page - 1);
          return;
        }
        setResult(data);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [fetchPage, page, reloadKey]);

  return { result, error, setPage, reload };
}
