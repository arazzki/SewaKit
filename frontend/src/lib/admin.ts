import { api } from "@/lib/api";
import type { RentalStatus } from "@/lib/rentals";

export interface AdminSummary {
  users: { total: number; newThisWeek: number };
  items: { total: number; active: number };
  rentals: { active: number; overdue: number };
  heldFunds: number;
  /** Serah terima 30 hari terakhir, terbanyak lebih dulu. */
  codLocations: { location: string; count: number }[];
}

export interface AdminRental {
  id: number;
  itemName: string;
  renterName: string;
  renterNim: string | null;
  ownerName: string;
  codLocation: string;
  /** Biaya sewa ditambah deposit. */
  total: number;
  status: RentalStatus;
  createdAt: string;
}

export interface AdminRentalPage {
  data: AdminRental[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  items_count: number;
}

export async function fetchAdminSummary(): Promise<AdminSummary> {
  return (await api<{ data: AdminSummary }>("/admin/dashboard")).data;
}

export function fetchAdminRentals(
  statuses: readonly RentalStatus[],
  page: number,
): Promise<AdminRentalPage> {
  const query = new URLSearchParams({ page: String(page) });
  statuses.forEach((status) => query.append("status[]", status));
  return api<AdminRentalPage>(`/admin/rentals?${query}`);
}

export async function fetchCategories(): Promise<AdminCategory[]> {
  return (await api<{ categories: AdminCategory[] }>("/categories")).categories;
}

export async function createCategory(name: string): Promise<AdminCategory> {
  return (
    await api<{ category: AdminCategory }>("/admin/categories", {
      method: "POST",
      body: { name },
    })
  ).category;
}

export async function renameCategory(slug: string, name: string): Promise<AdminCategory> {
  return (
    await api<{ category: AdminCategory }>(`/admin/categories/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: { name },
    })
  ).category;
}

export function deleteCategory(slug: string): Promise<unknown> {
  return api(`/admin/categories/${encodeURIComponent(slug)}`, { method: "DELETE" });
}
