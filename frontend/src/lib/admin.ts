import type { Reputation } from "@/components/UserRating";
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

export interface AdminUser {
  id: number;
  name: string;
  nim: string | null;
  email: string;
  phone: string | null;
  rating: Reputation;
  itemsCount: number;
  /** Sebagai pemilik maupun penyewa. */
  ongoingRentals: number;
  /** Tagihan denda yang belum lunas. */
  unpaidFines: number;
  /** Null berarti tidak diblokir. */
  blockedAt: string | null;
  blockedReason: string | null;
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

export function fetchUsers(q: string, onlyBlocked: boolean, page: number) {
  const query = new URLSearchParams({ page: String(page) });
  if (q) query.set("q", q);
  if (onlyBlocked) query.set("blocked", "1");
  return api<QueuePage<AdminUser>>(`/admin/users?${query}`);
}

export const blockUser = (id: number, reason: string) =>
  api(`/admin/users/${id}/block`, { method: "POST", body: { reason } });

export const unblockUser = (id: number) => api(`/admin/users/${id}/unblock`, { method: "POST" });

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
