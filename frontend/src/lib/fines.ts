/** Aturan deposit bertingkat dan tagihan denda (fitur 3 dan 10). Batas sebenarnya dicek server. */
import { api } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { QueuePage } from "@/lib/admin";

/** Barang sampai nilai ini bawaannya tanpa deposit. */
export const CHEAP_ITEM = 300_000;

export const depositPercent = (itemValue: number) => (itemValue <= CHEAP_ITEM ? 50 : 20);

/** Deposit terbesar untuk barang senilai ini, dibulatkan ke bawah ke Rp1.000. */
export const maxDeposit = (itemValue: number) =>
  Math.floor((itemValue * depositPercent(itemValue)) / 100_000) * 1000;

export type FineBillStatus = "UNPAID" | "PAID" | "WAIVED";

export interface FineBill {
  id: number;
  rentalId: number;
  itemName: string;
  renterName: string;
  ownerName: string;
  amount: number;
  status: FineBillStatus;
  /** Halaman bayar Xendit yang masih terbuka. */
  invoiceUrl: string | null;
  waiveReason: string | null;
  createdAt: string;
}

/** Penjelasan deposit untuk penyewa. `itemValue` hanya ada kalau barangnya tanpa deposit. */
export function depositNote(deposit: number, itemValue?: number | null): string {
  if (deposit > 0) return "Deposit kembali setelah barang dicek, dikurangi denda kalau ada.";
  return itemValue
    ? `Tanpa deposit. Kalau telat, rusak, atau hilang, dendanya ditagih, maksimal ${formatRupiah(itemValue)}.`
    : "Barang ini disewakan tanpa deposit.";
}

/** Akibat bagi penyewa kalau menyetujui hasil pengembalian dengan denda ini. */
export function returnOutcome(deposit: number, fine: number): string {
  if (deposit > 0) {
    const refund = `Deposit Anda kembali ${formatRupiah(Math.max(0, deposit - fine))}`;
    return fine > 0 ? `${refund}, setelah dipotong denda ${formatRupiah(fine)}.` : `${refund}, tanpa denda.`;
  }
  return fine > 0
    ? `Denda ${formatRupiah(fine)} ditagihkan ke Anda dan harus dibayar sebelum menyewa lagi.`
    : "Tidak ada denda.";
}

/** Tagihan pengguna ini yang belum lunas. */
export async function fetchMyFines(): Promise<FineBill[]> {
  return (await api<{ data: FineBill[] }>("/fine-bills")).data;
}

async function post(path: string, body?: object): Promise<FineBill> {
  return (await api<{ data: FineBill }>(path, { method: "POST", body })).data;
}

/** Buat tautan bayar, atau ambil yang masih terbuka. */
export const createFineInvoice = (id: number) => post(`/fine-bills/${id}/invoice`);

/** Server menanyakan status terbaru ke Xendit. */
export const checkFine = (id: string) => post(`/fine-bills/${encodeURIComponent(id)}/check`);

export const fetchUnpaidFines = (page: number) =>
  api<QueuePage<FineBill>>(`/admin/fine-bills?page=${page}`);

export const waiveFine = (id: number, reason: string) =>
  post(`/admin/fine-bills/${id}/waive`, { reason });
