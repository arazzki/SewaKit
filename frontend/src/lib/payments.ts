import { api } from "@/lib/api";

export interface Payment {
  id: number;
  rentalId: number;
  status: "PENDING" | "PAID" | "EXPIRED" | "FAILED" | "REFUNDED";
  rentalAmount: number;
  depositAmount: number;
  totalAmount: number;
  /** Halaman bayar Xendit. Hanya ada selama tagihannya masih terbuka. */
  invoiceUrl: string | null;
  paidAt: string | null;
  refundedAmount: number;
  /** PENDING: segera dikirim. SENT: diterima Xendit. FAILED: ditangani Admin. MANUAL: dikirim Admin. */
  refundStatus: "PENDING" | "SENT" | "FAILED" | "MANUAL" | null;
  /** Keterangan Admin untuk pengembalian manual. */
  refundNote: string | null;
}

/** Buat tagihan, atau ambil yang masih terbuka. */
export async function createInvoice(rentalId: number): Promise<Payment> {
  return (
    await api<{ data: Payment }>(`/payments/rentals/${rentalId}/invoice`, { method: "POST" })
  ).data;
}

/** Server menanyakan status terbaru ke Xendit. Null kalau belum pernah ada tagihan. */
export async function checkPayment(rentalId: string | number): Promise<Payment | null> {
  return (
    await api<{ data: Payment | null }>(
      `/payments/rentals/${encodeURIComponent(rentalId)}/check`,
      { method: "POST" },
    )
  ).data;
}
