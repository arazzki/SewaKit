import { api } from "@/lib/api";
import type { RentalParty, RentalStatus } from "@/lib/rentals";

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

export interface QueuePage<T> {
  data: T[];
  meta: { current_page: number; last_page: number };
}

export interface NoShowCase {
  id: number;
  itemName: string;
  renterName: string;
  ownerName: string;
  rentalCost: number;
  depositAmount: number;
  codLocation: string;
  codAt: string;
  /** Null kalau tidak ada yang melapor; setelah diputuskan, pihak yang dinyatakan absen. */
  reportedParty: RentalParty | null;
  notes: string | null;
  hasPhoto: boolean;
  objection: string | null;
  renterCheckedItem: boolean;
  needsDecision: boolean;
  resolutionNote: string | null;
}

export interface FailedRefund {
  id: number;
  rentalId: number;
  itemName: string;
  renterName: string;
  renterEmail: string;
  renterPhone: string | null;
  amount: number;
  reason: string;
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

export const fetchNoShows = (page: number) =>
  api<QueuePage<NoShowCase>>(`/admin/no-shows?page=${page}`);

export const resolveNoShow = (id: number, absentParty: RentalParty, note: string) =>
  api(`/admin/no-shows/${id}/resolve`, {
    method: "POST",
    body: { absent_party: absentParty, note },
  });

export const fetchFailedRefunds = (page: number) =>
  api<QueuePage<FailedRefund>>(`/admin/refunds?page=${page}`);

export const retryRefund = (id: number) => api(`/admin/refunds/${id}/retry`, { method: "POST" });

export const refundManually = (id: number, note: string) =>
  api(`/admin/refunds/${id}/manual`, { method: "POST", body: { note } });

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
