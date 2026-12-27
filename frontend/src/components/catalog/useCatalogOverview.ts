"use client";

import { useEffect, useState } from "react";
import {
  getCatalogCategories,
  offlineCategories,
  searchCatalog,
  searchOfflineCatalog,
  type CatalogCategory,
  type CatalogListItem,
} from "@/lib/catalog";

const POPULAR_COUNT = 8;
const MAX_AGE_MS = 60_000;

interface CatalogOverview {
  categories: CatalogCategory[];
  total: number;
  popular: CatalogListItem[];
  /** Backend tidak bisa dihubungi, yang tampil data contoh. */
  isOffline: boolean;
}

const EMPTY: CatalogOverview = { categories: [], total: 0, popular: [], isOffline: false };

const summarize = (
  categories: CatalogCategory[],
  popular: CatalogListItem[],
  isOffline: boolean,
): CatalogOverview => ({
  categories,
  popular,
  isOffline,
  total: categories.reduce((sum, category) => sum + category.itemCount, 0),
});

/** Navbar dan beranda memakai permintaan yang sama. */
let shared: { request: Promise<CatalogOverview>; startedAt: number } | null = null;

function loadOverview(): Promise<CatalogOverview> {
  if (shared && Date.now() - shared.startedAt < MAX_AGE_MS) return shared.request;

  const request = Promise.all([
    getCatalogCategories(),
    searchCatalog({ sort: "recommended", perPage: POPULAR_COUNT }),
  ])
    .then(([categories, page]) => summarize(categories, page.data, false))
    .catch(() => {
      // Jangan simpan kegagalan, supaya halaman berikutnya mencoba lagi.
      shared = null;
      return summarize(
        offlineCategories(),
        searchOfflineCatalog({ sort: "recommended" }).slice(0, POPULAR_COUNT),
        true,
      );
    });
  shared = { request, startedAt: Date.now() };
  return request;
}

/** Kategori, jumlah alat, dan alat populer. `refreshKey` berubah = cek ulang kalau sudah basi. */
export function useCatalogOverview(refreshKey?: string) {
  const [overview, setOverview] = useState<CatalogOverview | null>(null);

  useEffect(() => {
    let isStale = false;
    void loadOverview().then((result) => {
      if (!isStale) setOverview(result);
    });
    return () => {
      isStale = true;
    };
  }, [refreshKey]);

  return { ...(overview ?? EMPTY), isLoading: overview === null };
}
