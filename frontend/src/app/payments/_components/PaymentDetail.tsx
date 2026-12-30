"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import RentalOutcome from "@/components/rentals/RentalOutcome";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { toApiError, type ApiError } from "@/lib/api";
import { depositNote } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { checkPayment, createInvoice, type Payment } from "@/lib/payments";
import { fetchRental, formatDateTime, type Rental } from "@/lib/rentals";

const REFUND_TEXT = {
  PENDING: "Pengembalian dana sedang diproses.",
  SENT: "Pengembalian dana sudah dikirim ke metode pembayaran Anda.",
  MANUAL: "Admin sudah mengirim pengembalian dana Anda.",
  FAILED: "Pengembalian dana otomatis gagal. Admin perlu memprosesnya secara manual.",
} as const;

interface Loaded {
  rental: Rental;
  payment: Payment | null;
  /** Status dari Xendit tidak bisa diambil; data sewanya tetap ditampilkan. */
  checkError: string | null;
}

async function load(rentalId: string): Promise<Loaded> {
  let payment: Payment | null = null;
  let checkError: string | null = null;
  try {
    payment = await checkPayment(rentalId);
  } catch (e) {
    const error = toApiError(e);
    // Salah satu dari 401, 403, atau 404 juga akan dijawab oleh fetchRental.
    if (error.status >= 500) checkError = "Status pembayaran belum bisa dicek. Coba lagi sebentar.";
  }
  // Diambil setelahnya, karena pengecekan bisa mengubah status sewa jadi lunas.
  return { rental: await fetchRental(rentalId), payment, checkError };
}

export default function PaymentDetail({ rentalId }: { rentalId: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    let isStale = false;

    load(rentalId)
      .then((result) => {
        if (isStale) return;
        setData(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      })
      .finally(() => {
        if (!isStale) setIsChecking(false);
      });

    return () => {
      isStale = true;
    };
  }, [rentalId, reloadKey]);

  const recheck = () => {
    setIsChecking(true);
    setReloadKey((key) => key + 1);
  };

  const handlePay = async () => {
    setIsRedirecting(true);
    try {
      const { invoiceUrl } = await createInvoice(Number(rentalId));
      if (invoiceUrl) {
        window.location.assign(invoiceUrl);
        return;
      }
      recheck();
    } catch (e) {
      const apiError = toApiError(e);
      toast.error(
        apiError.status >= 500 ? "Layanan pembayaran sedang bermasalah. Coba lagi." : apiError.message,
      );
      // Sewanya bisa saja baru batal atau lewat batas waktu.
      recheck();
    }
    setIsRedirecting(false);
  };

  if (error?.status === 404) {
    return (
      <RentalEmpty title="Pesanan tidak ditemukan">
        Pesanan #{rentalId} tidak ada atau bukan milik Anda.
      </RentalEmpty>
    );
  }
  if (error) {
    return (
      <RentalError error={error} redirect={`/payments?rental=${rentalId}`} onRetry={recheck} />
    );
  }
  if (!data) return <RentalLoading />;

  const { rental, payment, checkError } = data;
  const isRenter = rental.viewerRole === "RENTER";
  const isWaiting = rental.status === "DISETUJUI_MENUNGGU_BAYAR";
  // Uang sudah masuk, tetapi sewanya masih menunggu giliran diproses server.
  const isSettling = isWaiting && payment?.status === "PAID";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <Card className="space-y-5 p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-muted pb-4">
          <span className="font-mono text-xs font-bold text-ink">Pesanan #{rental.id}</span>
          <RentalStatusBadge rental={rental} />
        </div>

        {checkError && (
          <p role="alert" className="rounded-xl border border-warning-border bg-warning-subtle p-3.5 text-xs text-warning-ink">
            {checkError}
          </p>
        )}

        {isWaiting && !isRenter && (
          <p className="text-sm text-ink-muted">Menunggu penyewa menyelesaikan pembayaran.</p>
        )}

        {isSettling && (
          <p role="status" className="text-sm text-ink-muted">
            Pembayaran diterima dan sedang diproses. Cek lagi sebentar.
          </p>
        )}

        {isWaiting && isRenter && !isSettling && (
          <>
            <p className="text-sm leading-relaxed text-ink-muted">
              Pilih kartu atau e-wallet yang tersedia (DANA, GoPay, ShopeePay) di halaman Xendit.
              Setelah selesai, Anda kembali ke halaman ini.
              {rental.paymentExpiresAt && (
                <>
                  {" "}
                  Bayar sebelum <strong className="text-ink">{formatDateTime(rental.paymentExpiresAt)}</strong>.
                </>
              )}
            </p>
            <Button
              size="lg"
              className="w-full"
              disabled={isRedirecting}
              onClick={handlePay}
            >
              <Lock className="size-4" />
              <span>
                {isRedirecting
                  ? "Membuka halaman pembayaran..."
                  : `Bayar ${formatRupiah(rental.rentalCost + rental.depositAmount)}`}
              </span>
              <ArrowUpRight className="size-4" />
            </Button>
          </>
        )}

        {isWaiting && (
          <Button variant="outline" size="sm" disabled={isChecking} onClick={recheck}>
            <RefreshCw className={`size-3.5 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Mengecek..." : "Cek Status Pembayaran"}</span>
          </Button>
        )}

        {rental.paidAt && !rental.cancelledBy && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-forest/25 bg-forest-subtle p-4 text-xs text-forest">
            <CheckCircle2 className="size-5 shrink-0" />
            <div className="space-y-3">
              <p>
                <strong className="block text-sm">Pembayaran diterima</strong>
                {formatDateTime(rental.paidAt)}.
                {rental.status === "SIAP_COD" && " Kontak untuk janjian COD sudah terbuka."}
              </p>
              <Button href={`/rentals/${rental.id}`} size="sm">
                {rental.status === "SIAP_COD" ? "Lihat Kontak COD" : "Lihat Pesanan"}
              </Button>
            </div>
          </div>
        )}

        {rental.status === "MENUNGGU_PERSETUJUAN" && (
          <p className="text-sm text-ink-muted">Pembayaran dibuka setelah pemilik menyetujui pengajuan.</p>
        )}

        <RentalOutcome rental={rental} />

        {payment?.refundStatus && (
          <p role="status" className="rounded-xl border border-hairline bg-canvas p-3.5 text-xs text-ink-muted">
            {REFUND_TEXT[payment.refundStatus]}
            {(payment.refundStatus === "SENT" || payment.refundStatus === "MANUAL") && (
              <> Jumlahnya <strong className="text-ink">{formatRupiah(payment.refundedAmount)}</strong>.</>
            )}
            {payment.refundNote && <> Keterangan: {payment.refundNote}</>}
          </p>
        )}
      </Card>

      <Card as="aside" className="space-y-5 p-6 lg:col-span-5">
        <div>
          <h2 className="text-base font-bold text-ink">{rental.itemName}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Pemilik: <strong className="text-ink">{rental.ownerName}</strong>
          </p>
          <p className="text-xs text-ink-muted">Titik COD: {rental.codLocation}</p>
        </div>
        <dl className="space-y-2.5 border-y border-surface-muted py-4 text-xs">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Sewa ({rental.totalDays} hari)</dt>
            <dd className="font-mono font-semibold text-ink">{formatRupiah(rental.rentalCost)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">Deposit jaminan</dt>
            <dd className="font-mono font-semibold text-ink">{formatRupiah(rental.depositAmount)}</dd>
          </div>
        </dl>
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold text-ink">Total</span>
          <span className="font-mono text-2xl font-bold text-accent-ink">
            {formatRupiah(rental.rentalCost + rental.depositAmount)}
          </span>
        </div>
        {!rental.cancelledBy && (
          <p className="flex items-start gap-2.5 rounded-xl border border-hairline bg-canvas p-3.5 text-xs leading-relaxed text-ink-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-forest" />
            <span>{depositNote(rental.depositAmount, rental.fineLimit)}</span>
          </p>
        )}
      </Card>
    </div>
  );
}
