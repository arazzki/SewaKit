"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { confirmAction } from "@/components/ConfirmDialog";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { toApiError, type ApiError } from "@/lib/api";
import {
  confirmReturn,
  disputeReturn,
  fetchHandovers,
  type Handover,
} from "@/lib/deposits";
import { returnOutcome } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { formatDateTime } from "@/lib/rentals";
import HandoverSummary from "./HandoverSummary";
import MyFines from "./MyFines";

/** Sama dengan batas di server. */
const MIN_REASON = 10;

/** Penyewa menyetujui hasil pengembalian, atau mengajukan keberatan ke Admin. */
function ReturnDecision({ handover, onDone }: { handover: Handover; onDone: () => void }) {
  const [isDisputing, setIsDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const [isSending, setIsSending] = useState(false);

  const send = async (request: Promise<Handover>, message: string) => {
    setIsSending(true);
    try {
      await request;
      toast.success(message);
    } catch (e) {
      toast.error(toApiError(e).message);
    }
    setIsSending(false);
    onDone();
  };

  const handleConfirm = async () => {
    const isConfirmed = await confirmAction({
      title: "Setujui hasil pengembalian?",
      description: `${returnOutcome(handover.depositAmount, handover.fineAmount ?? 0)} Setelah ini sewa selesai dan Anda tidak bisa mengajukan keberatan.`,
      confirmLabel: "Ya, setuju",
      variant: "forest",
    });
    if (!isConfirmed) return;
    await send(confirmReturn(handover.id), "Pengembalian disetujui. Sewa selesai.");
  };

  if (!isDisputing) {
    return (
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button
          variant="forest"
          disabled={isSending}
          onClick={() => void handleConfirm()}
        >
          <Check className="size-3.5" />
          {isSending ? "Memproses..." : "Setuju & Selesaikan"}
        </Button>
        <Button variant="danger" disabled={isSending} onClick={() => setIsDisputing(true)}>
          <X className="size-3.5" />
          Ajukan Keberatan
        </Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void send(disputeReturn(handover.id, reason), "Keberatan terkirim ke Admin.");
      }}
    >
      <label htmlFor={`reason-${handover.id}`} className="block text-xs font-semibold text-ink">
        Kenapa Anda tidak setuju? (minimal {MIN_REASON} karakter)
      </label>
      <textarea
        id={`reason-${handover.id}`}
        rows={3}
        required
        minLength={MIN_REASON}
        maxLength={1000}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
      />
      <div className="flex gap-2">
        <Button type="submit" variant="danger-solid" disabled={isSending}>
          {isSending ? "Mengirim..." : "Kirim Keberatan"}
        </Button>
        <Button variant="outline" disabled={isSending} onClick={() => setIsDisputing(false)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

function nextStep(h: Handover): string | null {
  const isRenter = h.myRole === "PENYEWA";
  switch (h.status) {
    case "SIAP_COD":
    case "DISEWA":
      return h.depositAmount > 0
        ? "Deposit ditahan sampai barang dikembalikan dan dicek pemilik."
        : "Sewa ini tanpa deposit. Denda baru dihitung setelah barang dicek pemilik.";
    case "MENUNGGU_KONFIRMASI_PENGEMBALIAN":
      return isRenter ? null : "Menunggu penyewa menyetujui hasil pengembalian.";
    case "SENGKETA":
      return "Admin sedang memeriksa. Uang ditahan sampai ada keputusan.";
    case "SELESAI":
      return null;
  }
}

export default function MyDeposits() {
  const [handovers, setHandovers] = useState<Handover[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let isStale = false;

    fetchHandovers()
      .then((result) => {
        if (isStale) return;
        setHandovers(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });

    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  if (error) return <RentalError error={error} redirect="/disputes" onRetry={reload} />;
  if (!handovers) return <RentalLoading />;
  if (handovers.length === 0) {
    return (
      <RentalEmpty title="Belum ada deposit atau denda">
        Deposit dan denda muncul di sini setelah sewa dibayar.
      </RentalEmpty>
    );
  }

  const cards = handovers.map((h) => {
    const step = nextStep(h);
    const isRenter = h.myRole === "PENYEWA";
    return (
      <Card key={h.id} className="space-y-5 p-6">
        <HandoverSummary
          handover={h}
          showEvidence={h.status === "MENUNGGU_KONFIRMASI_PENGEMBALIAN" || h.status === "SENGKETA"}
        />
        {h.confirmDeadlineAt && (
          <p className="text-xs font-semibold text-warning-ink">
            Batas tanggapan penyewa {formatDateTime(h.confirmDeadlineAt)}. Lewat dari itu, hasilnya dianggap
            disetujui.
          </p>
        )}
        {step && <p className="text-xs text-ink-muted">{step}</p>}
        {isRenter && h.status === "MENUNGGU_KONFIRMASI_PENGEMBALIAN" && (
          <>
            {h.depositAmount === 0 && (h.fineAmount ?? 0) > 0 && (
              <p className="text-xs font-semibold text-danger">
                Kalau setuju, denda {formatRupiah(h.fineAmount ?? 0)} ditagihkan ke Anda dan harus dibayar
                sebelum menyewa lagi.
              </p>
            )}
            <ReturnDecision handover={h} onDone={reload} />
          </>
        )}
        {isRenter && h.status === "SELESAI" && (h.depositRefund ?? 0) > 0 && (
          <Button href={`/payments?rental=${h.rentalId}`} variant="outline" size="sm">
            Cek Pengembalian Dana
          </Button>
        )}
      </Card>
    );
  });

  return (
    <>
      <MyFines version={reloadKey} onPaid={reload} />
      {cards}
    </>
  );
}
