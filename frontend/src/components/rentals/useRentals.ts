"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { toApiError, type ApiError } from "@/lib/api";
import {
  fetchRentals,
  type Rental,
  type RentalParty,
  type RentalStatus,
} from "@/lib/rentals";

const NO_STATUS_FILTER: readonly RentalStatus[] = [];

/** Daftar sewa milik pengguna. `statuses` harus konstan atau berasal dari state, bukan array baru tiap render. */
export function useRentals(
  role: RentalParty,
  statuses: readonly RentalStatus[] = NO_STATUS_FILTER,
) {
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Permintaan yang jawabannya sedang tampil; beda dari yang diminta berarti masih memuat.
  const [loadedFor, setLoadedFor] = useState<readonly RentalStatus[] | null>(null);

  useEffect(() => {
    let isStale = false;

    fetchRentals(role, statuses)
      .then((result) => {
        if (isStale) return;
        setRentals(result.data);
        setPage(1);
        setLastPage(result.meta.last_page);
        setTotal(result.meta.total);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      })
      .finally(() => {
        if (!isStale) setLoadedFor(statuses);
      });

    return () => {
      isStale = true;
    };
  }, [role, statuses, reloadKey]);

  /** Muat ulang tanpa mengosongkan daftar yang sedang tampil. */
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  const loadMore = async () => {
    setIsLoadingMore(true);
    try {
      const result = await fetchRentals(role, statuses, page + 1);
      setRentals((prev) => {
        // Data baru bisa menggeser halaman, jadi lewati yang sudah tampil.
        const shown = new Set(prev.map((r) => r.id));
        return [...prev, ...result.data.filter((r) => !shown.has(r.id))];
      });
      setPage(result.meta.current_page);
      setLastPage(result.meta.last_page);
      setTotal(result.meta.total);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const isLoading = loadedFor !== statuses;

  return {
    rentals: isLoading ? [] : rentals,
    total,
    isLoading,
    error: isLoading ? null : error,
    hasMore: !isLoading && page < lastPage,
    isLoadingMore,
    loadMore,
    refresh,
  };
}
