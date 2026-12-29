/**
 * Akses API katalog (Fitur 5: Katalog dan Pencarian).
 * Endpoint ada di backend/routes/api.php, prefix /catalog.
 */
import type { Reputation } from "@/components/UserRating";
import { api } from "@/lib/api";
import {
  CATEGORIES,
  DUMMY_ITEMS,
  getCategoryName,
  type CatalogItem,
} from "@/data/dummyItems";

/** Barang seperti yang dikirim API: sama dengan CatalogItem, tanpa jadwal sewa. */
export type CatalogListItem = Omit<CatalogItem, "bookedSlots" | "category"> & {
  /** Admin bisa menambah kategori, jadi tidak terbatas pada CategorySlug. */
  category: string;
  categoryName?: string;
  /** Tidak ada di data contoh. */
  itemId?: number;
  /** Batas denda. Di katalog hanya ada kalau barangnya tanpa deposit. */
  itemValue?: number | null;
  ownerId?: number;
  ownerRating?: Reputation;
};

export type CatalogSort =
  | "recommended"
  | "price_asc"
  | "price_desc"
  | "rating"
  | "name";

export type CatalogQuery = {
  q?: string;
  category?: string;
  location?: string;
  maxPrice?: number;
  available?: boolean;
  /** Hanya barang yang kosong selama rentang ini (YYYY-MM-DD). Keduanya harus diisi. */
  startDate?: string;
  endDate?: string;
  sort?: CatalogSort;
  page?: number;
  perPage?: number;
};

export type CatalogPage = {
  data: CatalogListItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type CatalogCategory = {
  slug: string;
  name: string;
  itemCount: number;
};

export type DayStatus = "available" | "hold" | "booked" | "past";

export type AvailabilityDay = {
  date: string;
  day: number;
  status: DayStatus;
  note: string | null;
};

export function searchCatalog(query: CatalogQuery): Promise<CatalogPage> {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.category) params.set("category", query.category);
  if (query.location) params.set("location", query.location);
  if (query.maxPrice !== undefined) params.set("max_price", String(query.maxPrice));
  if (query.available) params.set("available", "1");
  if (query.startDate && query.endDate) {
    params.set("start_date", query.startDate);
    params.set("end_date", query.endDate);
  }
  if (query.sort) params.set("sort", query.sort);
  params.set("page", String(query.page ?? 1));
  params.set("per_page", String(query.perPage ?? 24));

  return api<CatalogPage>(`/catalog/items?${params.toString()}`);
}

export async function getCatalogCategories(): Promise<CatalogCategory[]> {
  const result = await api<{ data: CatalogCategory[] }>("/catalog/categories");
  return result.data;
}

/** Titik COD yang benar-benar dipakai barang aktif. */
export async function getCatalogCodLocations(): Promise<string[]> {
  const result = await api<{ data: { codLocations: string[] } }>("/catalog/filters");
  return result.data.codLocations;
}

export async function getCatalogItem(id: string): Promise<CatalogListItem> {
  const result = await api<{ data: CatalogListItem }>(
    `/catalog/items/${encodeURIComponent(id)}`,
  );
  return result.data;
}

/** month: "YYYY-MM" */
export async function getItemAvailability(
  id: string,
  month: string,
): Promise<AvailabilityDay[]> {
  const result = await api<{ data: { days: AvailabilityDay[] } }>(
    `/catalog/items/${encodeURIComponent(id)}/availability?month=${month}`,
  );
  return result.data.days;
}

/* ------------------------------------------------------------------ */
/* Cadangan saat backend tidak bisa dihubungi: pakai data contoh.      */
/* ------------------------------------------------------------------ */

const SORTERS: Record<CatalogSort, (a: CatalogListItem, b: CatalogListItem) => number> = {
  recommended: (a, b) =>
    Number(b.unitsAvailable > 0) - Number(a.unitsAvailable > 0) ||
    (b.rating ?? -1) - (a.rating ?? -1) ||
    b.completedRentals - a.completedRentals,
  price_asc: (a, b) => a.pricePerDay - b.pricePerDay,
  price_desc: (a, b) => b.pricePerDay - a.pricePerDay,
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Aturan filter yang sama dengan backend, dijalankan pada DUMMY_ITEMS. */
export function searchOfflineCatalog(query: CatalogQuery): CatalogListItem[] {
  const keyword = query.q?.trim().toLowerCase() ?? "";

  return DUMMY_ITEMS.filter((item) => {
    const matchesKeyword =
      keyword === "" ||
      [item.name, item.sku, item.description, item.ownerName, getCategoryName(item.category)]
        .some((text) => text.toLowerCase().includes(keyword));

    return (
      matchesKeyword &&
      (!query.category || item.category === query.category) &&
      (!query.location || item.codLocation === query.location) &&
      (query.maxPrice === undefined || item.pricePerDay <= query.maxPrice) &&
      (!query.available || item.unitsAvailable > 0)
    );
  }).sort(SORTERS[query.sort ?? "recommended"]);
}

export function offlineCategories(): CatalogCategory[] {
  return CATEGORIES.map((category) => ({
    ...category,
    itemCount: DUMMY_ITEMS.filter((item) => item.category === category.slug).length,
  }));
}

/** Jadwal contoh (nomor tanggal) diterapkan ke bulan yang sedang dilihat. */
export function offlineAvailability(id: string, month: string, today: Date): AvailabilityDay[] {
  const [year, monthIndex] = month.split("-").map(Number);
  const daysInMonth = new Date(year, monthIndex, 0).getDate();
  const slots = DUMMY_ITEMS.find((item) => item.id === id)?.bookedSlots ?? [];
  const todayKey = toDateKey(today);

  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const slot = slots.find((s) => s.day === day);

    return {
      date,
      day,
      status: date < todayKey ? "past" : (slot?.status ?? "available"),
      note: slot?.note ?? null,
    };
  });
}

export function toDateKey(date: Date): string {
  return `${toMonthKey(date)}-${String(date.getDate()).padStart(2, "0")}`;
}

export function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
