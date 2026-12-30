"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  SlidersHorizontal,
  RotateCcw,
  MapPin,
  ArrowUpDown,
  PackageSearch,
  WifiOff,
  Loader2,
} from "lucide-react";
import { toApiError } from "@/lib/api";
import {
  getCatalogCategories,
  getCatalogCodLocations,
  offlineCategories,
  searchCatalog,
  searchOfflineCatalog,
  type CatalogCategory,
  type CatalogListItem,
  type CatalogQuery,
  type CatalogSort,
} from "@/lib/catalog";
import { COD_LABELS } from "@/lib/cod";
import { formatRupiah } from "@/lib/format";
import { jakartaDate } from "@/lib/rentals";
import Input from "@/components/ui/input";
import SearchInput from "@/components/ui/search-input";
import GlidePillTabs from "@/components/ui/glide-pill-tabs";
import ItemCard from "./ItemCard";

type SortOption =
  | "rekomendasi"
  | "harga-terendah"
  | "harga-tertinggi"
  | "rating-tertinggi"
  | "nama";

const SORT_TO_API: Record<SortOption, CatalogSort> = {
  rekomendasi: "recommended",
  "harga-terendah": "price_asc",
  "harga-tertinggi": "price_desc",
  "rating-tertinggi": "rating",
  nama: "name",
};

const PRICE_CEILING = 100000;
const PAGE_SIZE = 24;

type SearchResult = {
  key: string;
  items: CatalogListItem[];
  total: number;
  page: number;
  lastPage: number;
  /** "offline" = backend tidak bisa dihubungi, data contoh yang ditampilkan. */
  source: "api" | "offline";
};

const ALL_COD_POINTS = "Semua titik COD";
const ALL_CATEGORIES = "semua";

function CatalogFilterContent({
  initialCategory,
  initialQuery,
  hasUrlParams,
}: {
  initialCategory: string;
  initialQuery: string;
  hasUrlParams: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [maxPrice, setMaxPrice] = useState<number>(100000);
  const [codPoint, setCodPoint] = useState<string>(ALL_COD_POINTS);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState<SortOption>("rekomendasi");

  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const apiQuery = useMemo<CatalogQuery>(
    () => ({
      q: debouncedQuery,
      category: category === ALL_CATEGORIES ? undefined : category,
      location: codPoint === ALL_COD_POINTS ? undefined : codPoint,
      maxPrice: maxPrice < PRICE_CEILING ? maxPrice : undefined,
      available: onlyAvailable,
      // Selama tanggalnya belum lengkap atau terbalik, filter ini belum dipakai.
      ...(startDate && endDate >= startDate ? { startDate, endDate } : {}),
      sort: SORT_TO_API[sort],
      perPage: PAGE_SIZE,
    }),
    [debouncedQuery, category, codPoint, maxPrice, onlyAvailable, startDate, endDate, sort],
  );
  const queryKey = JSON.stringify(apiQuery);

  const [result, setResult] = useState<SearchResult | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const latestKey = useRef(queryKey);

  // Ambil hasil dari API setiap filter berubah; kalau backend mati, pakai data contoh.
  useEffect(() => {
    latestKey.current = queryKey;
    searchCatalog({ ...apiQuery, page: 1 })
      .then((page) => {
        if (latestKey.current !== queryKey) return;
        setResult({
          key: queryKey,
          items: page.data,
          total: page.meta.total,
          page: page.meta.current_page,
          lastPage: page.meta.last_page,
          source: "api",
        });
      })
      .catch((error) => {
        if (latestKey.current !== queryKey) return;
        // Error validasi (422) tetap error; selain itu anggap backend tidak tersedia.
        if (toApiError(error).status === 422) {
          setResult({ key: queryKey, items: [], total: 0, page: 1, lastPage: 1, source: "api" });
          return;
        }
        const items = searchOfflineCatalog(apiQuery);
        setResult({ key: queryKey, items, total: items.length, page: 1, lastPage: 1, source: "offline" });
      });
  }, [apiQuery, queryKey]);

  const [categories, setCategories] = useState<CatalogCategory[] | null>(null);
  useEffect(() => {
    getCatalogCategories()
      .then(setCategories)
      .catch(() => setCategories(offlineCategories()));
  }, []);

  // Pilihan titik COD mengikuti barang yang ada, termasuk titik di luar daftar resmi.
  const [codLocations, setCodLocations] = useState(COD_LABELS);
  useEffect(() => {
    getCatalogCodLocations()
      .then(setCodLocations)
      .catch(() => {});
  }, []);

  const isLoading = result === null || result.key !== queryKey;
  const filteredItems = result?.items ?? [];
  const isOffline = result?.source === "offline";

  const categoryCounts = useMemo(() => {
    const list = categories ?? offlineCategories();
    const counts: Record<string, number> = {};
    for (const cat of list) counts[cat.slug] = cat.itemCount;
    counts.semua = list.reduce((sum, cat) => sum + cat.itemCount, 0);
    return counts;
  }, [categories]);

  async function loadMore() {
    if (!result || result.page >= result.lastPage) return;
    setLoadingMore(true);
    try {
      const page = await searchCatalog({ ...apiQuery, page: result.page + 1 });
      if (latestKey.current !== result.key) return;
      setResult({
        ...result,
        items: [...result.items, ...page.data],
        page: page.meta.current_page,
        lastPage: page.meta.last_page,
      });
    } catch {
      // Biarkan hasil yang sudah ada; pengguna bisa mencoba lagi.
    } finally {
      setLoadingMore(false);
    }
  }

  const isFiltered =
    query !== "" ||
    category !== ALL_CATEGORIES ||
    maxPrice < PRICE_CEILING ||
    codPoint !== ALL_COD_POINTS ||
    onlyAvailable ||
    startDate !== "" ||
    endDate !== "";

  function resetFilters() {
    setQuery("");
    setCategory(ALL_CATEGORIES);
    setMaxPrice(PRICE_CEILING);
    setCodPoint(ALL_COD_POINTS);
    setOnlyAvailable(false);
    setStartDate("");
    setEndDate("");
    setSort("rekomendasi");
    if (hasUrlParams) {
      router.replace("/catalog", { scroll: false });
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl border p-4 sm:p-5">
        {/* Top Row: Search + Sort + COD Location */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SearchInput
              value={query}
              onChange={setQuery}
              enableSlashFocus
              shortcut="/"
              placeholder="Cari alat, SKU, atau pemilik"
            />
          </div>

          <div className="lg:col-span-3">
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3.5 z-10 size-4 text-ink-subtle" />
              <select
                aria-label="Filter Titik COD"
                value={codPoint}
                onChange={(e) => setCodPoint(e.target.value)}
                className="h-11 w-full rounded-xl border border-ink/12 bg-white/65 pl-9 pr-3 text-xs font-medium text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md focus:border-ink/45 focus:bg-white/90 focus:outline-none"
              >
                {[ALL_COD_POINTS, ...codLocations].map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3.5 z-10 size-4 text-ink-subtle" />
              <select
                aria-label="Urutkan Katalog"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="h-11 w-full rounded-xl border border-ink/12 bg-white/65 pl-9 pr-3 text-xs font-medium text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md focus:border-ink/45 focus:bg-white/90 focus:outline-none"
              >
                <option value="rekomendasi">Urutan: Rekomendasi</option>
                <option value="harga-terendah">Tarif: Terendah ke Tinggi</option>
                <option value="harga-tertinggi">Tarif: Tertinggi ke Rendah</option>
                <option value="rating-tertinggi">Rating: Tertinggi</option>
                <option value="nama">Alfabetis: A - Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Middle Row: Animated Glide Pill Category Tabs */}
        <div className="mt-4 border-t border-surface-muted pt-4">
          <GlidePillTabs
            ariaLabel="Filter Kategori Alat"
            value={category}
            onChange={(key) => setCategory(key)}
            options={[
              {
                key: ALL_CATEGORIES,
                label: "Semua Kategori",
                count: categoryCounts.semua,
              },
              ...(categories ?? offlineCategories()).map((option) => ({
                key: option.slug,
                label: option.name,
                count: option.itemCount,
              })),
            ]}
          />
        </div>

        {/* Hanya barang yang kosong di tanggal yang dibutuhkan */}
        <div className="mt-4 border-t border-surface-muted pt-3.5">
          <div className="grid grid-cols-1 gap-3 sm:max-w-md sm:grid-cols-2">
            <div>
              <label htmlFor="catalog-start" className="mb-1.5 block text-xs font-medium text-ink">
                Dipakai dari
              </label>
              <Input
                id="catalog-start"
                type="date"
                min={jakartaDate()}
                value={startDate}
                onChange={(e) => {
                  const picked = e.target.value;
                  setStartDate(picked);
                  // Sehari saja sampai pengguna memilih tanggal selesai yang lain.
                  if (!picked || endDate < picked) setEndDate(picked);
                }}
                className="font-mono"
              />
            </div>
            <div>
              <label htmlFor="catalog-end" className="mb-1.5 block text-xs font-medium text-ink">
                Sampai
              </label>
              <Input
                id="catalog-end"
                type="date"
                min={startDate || jakartaDate()}
                disabled={!startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>
          {startDate && endDate < startDate && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              Tanggal selesai harus sama atau setelah tanggal mulai.
            </p>
          )}
        </div>

        {/* Bottom Row: Price Ceiling Slider + Ready COD Switch */}
        <div className="mt-4 flex flex-col justify-between gap-4 border-t border-surface-muted pt-3.5 sm:flex-row sm:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-3 sm:max-w-xl">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-ink-muted">
              <SlidersHorizontal className="size-3.5 text-accent" />
              Batas Tarif/Hari:
            </span>
            <input
              type="range"
              min={5000}
              max={100000}
              step={5000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-accent"
              aria-label="Rentang tarif maksimal per hari"
            />
            <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs font-bold text-ink">
              ≤ {formatRupiah(maxPrice)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink select-none">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-hairline accent-forest"
              />
              <span>Hanya unit siap COD hari ini</span>
            </label>

            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent-ink transition hover:bg-accent hover:text-white"
              >
                <RotateCcw className="size-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {isOffline && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-warning-border bg-warning-subtle px-4 py-3 text-xs text-warning-ink"
        >
          <WifiOff className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Server katalog tidak bisa dihubungi.</strong> Sementara ini
            yang tampil adalah data contoh. Pastikan backend menyala, lalu muat
            ulang halaman.
          </p>
        </div>
      )}

      {/* Results Meta Bar */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-ink-muted" aria-live="polite">
          {isLoading && result === null ? (
            "Memuat katalog..."
          ) : (
            <>
              Menampilkan{" "}
              <span className="font-mono font-bold text-ink">
                {result?.total ?? 0}
              </span>{" "}
              dari <span className="font-mono">{categoryCounts.semua}</span> alat
              terdaftar
            </>
          )}
        </p>
        {isLoading && result !== null && (
          <Loader2 className="size-4 animate-spin text-ink-subtle" aria-label="Memuat" />
        )}
      </div>

      {/* Equipment Grid */}
      {result === null ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-96 animate-pulse rounded-2xl border border-hairline bg-surface"
            />
          ))}
        </div>
      ) : filteredItems.length > 0 ? (
        <>
          <div
            className={`grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
              isLoading ? "opacity-60" : ""
            }`}
          >
            {filteredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>

          {result.page < result.lastPage && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink transition hover:border-ink disabled:cursor-wait disabled:bg-surface-strong disabled:text-ink-subtle"
              >
                {loadingMore && <Loader2 className="size-3.5 animate-spin" />}
                <span>Tampilkan lebih banyak</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="glass-panel rounded-2xl border border-dashed p-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-muted">
            <PackageSearch className="size-5" />
          </div>
          <p className="text-sm font-bold text-ink">
            Tidak ditemukan alat yang sesuai
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Coba ubah kata kunci atau reset filter pencarian.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-medium text-canvas transition hover:bg-ink-muted"
          >
            <RotateCcw className="size-3.5" />
            <span>Reset Seluruh Filter</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function CatalogView() {
  const searchParams = useSearchParams();
  // Kategori bisa ditambah admin, jadi slug apa pun diteruskan; yang tidak dikenal hasilnya kosong.
  const urlCategory = searchParams.get("category") || ALL_CATEGORIES;
  const urlQuery = searchParams.get("q") ?? "";
  const hasUrlParams = searchParams.toString().length > 0;

  return (
    <CatalogFilterContent
      key={`${urlCategory}|${urlQuery}`}
      initialCategory={urlCategory}
      initialQuery={urlQuery}
      hasUrlParams={hasUrlParams}
    />
  );
}
