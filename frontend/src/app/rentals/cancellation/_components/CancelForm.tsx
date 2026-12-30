"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { confirmAction } from "@/components/ConfirmDialog";
import Button from "@/components/ui/button";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import {
  cancelRental,
  fetchCancellationPreview,
  formatDateTime,
  type Rental,
  type Settlement,
} from "@/lib/rentals";
import RentalSelect from "./RentalSelect";

function ruleFor(rental: Rental, settlement: Settlement): string {
  if (!rental.paidAt) return "Belum dibayar, jadi pembatalan bebas biaya.";
  if (rental.viewerRole === "OWNER") return "Dibatalkan pemilik: seluruh dana kembali ke penyewa.";
  return settlement.ownerCompensation > 0
    ? `Kurang dari 12 jam sebelum COD: ${rental.depositAmount > 0 ? "deposit kembali penuh, " : ""}50% biaya sewa untuk pemilik.`
    : "Lebih dari 12 jam sebelum COD: seluruh dana kembali.";
}

/** `rentals` tidak boleh kosong. */
export default function CancelForm({
  rentals,
  initialId,
  onDone,
  onConflict,
}: {
  rentals: Rental[];
  initialId: number | null;
  onDone: (message: string) => void;
  onConflict: () => void;
}) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [preview, setPreview] = useState<{
    rental: Rental;
    settlement: Settlement | null;
    error: string | null;
  } | null>(null);

  const rental = rentals.find((r) => r.id === selectedId) ?? rentals[0];
  // Dibandingkan per objek: setelah daftar dimuat ulang, hitungannya diminta lagi.
  const current = preview?.rental === rental ? preview : null;

  useEffect(() => {
    let isStale = false;

    fetchCancellationPreview(rental.id)
      .then((settlement) => {
        if (!isStale) setPreview({ rental, settlement, error: null });
      })
      .catch((e: unknown) => {
        if (!isStale) setPreview({ rental, settlement: null, error: toApiError(e).message });
      });

    return () => {
      isStale = true;
    };
  }, [rental]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const settlement = current?.settlement;
    if (isSubmitting || !settlement) return;

    const isConfirmed = await confirmAction({
      title: `Batalkan pesanan #${rental.id}?`,
      description: (
        <>
          <p className="font-semibold text-ink">{rental.itemName}</p>
          <p>
            {rental.paidAt
              ? `Penyewa menerima ${formatRupiah(settlement.refundAmount)}, pemilik menerima ${formatRupiah(settlement.ownerCompensation)}.`
              : "Belum dibayar, jadi pembatalan bebas biaya."}{" "}
            Pesanan yang batal tidak bisa dilanjutkan lagi.
          </p>
        </>
      ),
      confirmLabel: "Ya, batalkan",
      cancelLabel: "Kembali",
      variant: "danger-solid",
    });
    if (!isConfirmed) return;

    setIsSubmitting(true);
    try {
      const cancelled = await cancelRental(rental.id, reason);
      setReason("");
      onDone(
        cancelled.paidAt
          ? `Pesanan #${cancelled.id} dibatalkan. Hak penyewa ${formatRupiah(cancelled.refundAmount ?? 0)}, hak pemilik ${formatRupiah(cancelled.ownerCompensation ?? 0)}.`
          : `Pesanan #${cancelled.id} dibatalkan tanpa biaya. Jadwalnya dibuka kembali.`,
      );
    } catch (err) {
      const error = toApiError(err);
      toast.error(error.message);
      if (error.status === 409) onConflict();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-8">
        <h2 className="mb-5 text-base font-bold text-ink">Batalkan Pesanan</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <RentalSelect
            id="cancel-rental"
            label="Pilih Pesanan"
            rentals={rentals}
            value={rental.id}
            onChange={setSelectedId}
          />

          <div>
            <label
              htmlFor="cancel-reason"
              className="mb-1.5 block text-xs font-semibold text-ink-muted"
            >
              Alasan Pembatalan
            </label>
            <textarea
              id="cancel-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Jadwal praktikum laboratorium diundur ke minggu depan oleh asisten..."
              className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            variant="danger-solid"
            size="lg"
            disabled={isSubmitting || !reason.trim() || !current?.settlement}
            className="w-full font-semibold"
          >
            Konfirmasi Pembatalan
          </Button>
        </form>
      </div>

      <div className="h-fit rounded-2xl border border-hairline bg-surface p-6 lg:col-span-4">
        <RentalStatusBadge rental={rental} />
        <h3 className="mt-3 text-base font-bold text-ink">{rental.itemName}</h3>
        <p className="mt-1 text-xs text-ink-muted">COD: {formatDateTime(rental.codAt)}</p>

        <dl className="my-5 space-y-2.5 border-y border-surface-muted py-4 text-xs">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Biaya Sewa Terbayar</dt>
            <dd className="font-mono font-semibold text-ink">
              {formatRupiah(rental.paidAt ? rental.rentalCost : 0)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">Deposit Terbayar</dt>
            <dd className="font-mono font-semibold text-ink">
              {formatRupiah(rental.paidAt ? rental.depositAmount : 0)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-surface-muted pt-2.5">
            <dt className="font-bold text-ink">Kembali ke Penyewa</dt>
            <dd className="font-mono text-sm font-bold text-forest">
              {current?.settlement ? formatRupiah(current.settlement.refundAmount) : "-"}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="font-bold text-ink">Kompensasi Pemilik</dt>
            <dd className="font-mono text-sm font-bold text-accent-ink">
              {current?.settlement ? formatRupiah(current.settlement.ownerCompensation) : "-"}
            </dd>
          </div>
        </dl>

        <p
          className="rounded-xl border border-hairline bg-surface-subtle p-3.5 text-xs leading-relaxed text-ink-muted"
          aria-live="polite"
        >
          {!current && "Menghitung pengembalian dana..."}
          {current?.error}
          {current?.settlement && ruleFor(rental, current.settlement)}
        </p>
      </div>
    </div>
  );
}
