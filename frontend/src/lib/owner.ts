/** Akses API pemilik barang: kelola barang (fitur 3) serta saldo dan penarikan (fitur 4). */
import { api } from "@/lib/api";
import type { CatalogListItem } from "@/lib/catalog";
import type { RentalStatus } from "@/lib/rentals";

/* ---------------------------- Barang ---------------------------- */

/** `id` adalah slug, sama seperti di katalog. */
export type OwnerItem = CatalogListItem & { categoryId: number; isActive: boolean };

export const ITEM_CONDITIONS = ["Baru", "Sangat baik", "Baik"] as const;

/** Sama dengan batas di server. */
export const MAX_ITEM_PHOTO_BYTES = 2 * 1024 * 1024;

export interface ItemInput {
  category_id: number;
  name: string;
  description: string;
  price_per_day: number;
  deposit: number;
  item_value: number;
  cod_location: string;
  condition: string;
  units_available: number;
}

const itemPath = (id: string) => `/owner/items/${encodeURIComponent(id)}`;

export async function fetchOwnerItems(): Promise<OwnerItem[]> {
  return (await api<{ data: OwnerItem[] }>("/owner/items")).data;
}

/** Tambah barang, atau ubah barang kalau `id` diisi. */
export async function saveItem(
  input: ItemInput,
  photo: File | null,
  id?: string,
): Promise<OwnerItem> {
  const body = new FormData();
  Object.entries(input).forEach(([key, value]) => body.set(key, String(value)));
  if (photo) body.set("photo", photo);
  // PHP hanya membaca berkas dari POST, jadi PUT dikirim lewat _method.
  if (id) body.set("_method", "PUT");

  return (
    await api<{ data: OwnerItem }>(id ? itemPath(id) : "/owner/items", { method: "POST", body })
  ).data;
}

export async function setItemActive(id: string, isActive: boolean): Promise<OwnerItem> {
  return (
    await api<{ data: OwnerItem }>(itemPath(id), {
      method: "PUT",
      body: { is_active: isActive },
    })
  ).data;
}

export const deleteItem = (id: string) => api<unknown>(itemPath(id), { method: "DELETE" });

/* ---------------------------- Saldo ---------------------------- */

export interface WalletSummary {
  balance: number;
  pendingWithdrawal: number;
  totalWithdrawn: number;
  totalEarned: number;
}

export interface WalletCredit {
  id: number;
  rentalId: number;
  itemName: string;
  rentalStatus: RentalStatus;
  type: "RENT" | "FINE";
  amount: number;
  createdAt: string;
}

export type WithdrawalStatus = "pending" | "approved" | "rejected";

export const WITHDRAWAL_STATUS = {
  pending: { label: "Diproses", variant: "hold" },
  approved: { label: "Ditransfer", variant: "available" },
  rejected: { label: "Ditolak", variant: "danger" },
} as const satisfies Record<WithdrawalStatus, { label: string; variant: string }>;

export interface Withdrawal {
  id: number;
  /** Hanya ada di daftar Admin. */
  ownerName?: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: WithdrawalStatus;
  rejectReason: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface WithdrawalPage {
  data: Withdrawal[];
  meta: { current_page: number; last_page: number };
}

/** Sama dengan batas di server. */
export const MIN_WITHDRAWAL = 10_000;

/** Rekening tujuan penarikan, diatur sekali di Profil. */
export interface BankAccount {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

const toBankAccountBody = (account: BankAccount) => ({
  bank_name: account.bankName,
  account_number: account.accountNumber,
  account_name: account.accountName,
});

export async function fetchBankAccount(): Promise<BankAccount | null> {
  return (await api<{ data: BankAccount | null }>("/owner/bank-account")).data;
}

export async function saveBankAccount(account: BankAccount): Promise<BankAccount> {
  return (
    await api<{ data: BankAccount }>("/owner/bank-account", {
      method: "PUT",
      body: toBankAccountBody(account),
    })
  ).data;
}

export interface WalletData {
  summary: WalletSummary;
  credits: WalletCredit[];
  withdrawals: Withdrawal[];
  week: DailyIncome[];
  bankAccount: BankAccount | null;
}

export async function fetchWallet(): Promise<WalletData> {
  const [summary, credits, withdrawals, bankAccount] = await Promise.all([
    api<{ data: WalletSummary }>("/owner/wallet"),
    api<{ data: WalletCredit[] }>("/owner/wallet/credits"),
    api<{ data: Withdrawal[] }>("/owner/withdrawals"),
    fetchBankAccount(),
  ]);

  return {
    summary: summary.data,
    credits: credits.data,
    withdrawals: withdrawals.data,
    week: weeklyIncome(credits.data, new Date()),
    bankAccount,
  };
}

export async function requestWithdrawal(amount: number, account: BankAccount): Promise<Withdrawal> {
  return (
    await api<{ data: Withdrawal }>("/owner/withdrawals", {
      method: "POST",
      body: { amount, ...toBankAccountBody(account) },
    })
  ).data;
}

export interface DailyIncome {
  date: string;
  label: string;
  amount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WIB_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
const WIB_DAY = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "short" });

/** Pemasukan tiap hari selama 7 hari terakhir (WIB), hari ini paling akhir. */
function weeklyIncome(credits: WalletCredit[], today: Date): DailyIncome[] {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today.getTime() - (6 - index) * DAY_MS);
    const date = WIB_DATE.format(day);

    return {
      date,
      label: WIB_DAY.format(day),
      amount: credits
        .filter((credit) => WIB_DATE.format(new Date(credit.createdAt)) === date)
        .reduce((sum, credit) => sum + credit.amount, 0),
    };
  });
}

/* ---------------------------- Admin ---------------------------- */

export const fetchWithdrawalQueue = (page = 1) =>
  api<WithdrawalPage>(`/admin/withdrawals?page=${page}`);

export const approveWithdrawal = (id: number) =>
  api<{ data: Withdrawal }>(`/admin/withdrawals/${id}/approve`, { method: "POST" });

export const rejectWithdrawal = (id: number, reason: string) =>
  api<{ data: Withdrawal }>(`/admin/withdrawals/${id}/reject`, {
    method: "POST",
    body: { reason },
  });
