"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { confirmAction } from "@/components/ConfirmDialog";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { fetchDisputes, resolveDispute, type DisputePage, type Handover } from "@/lib/deposits";
import HandoverSummary from "./HandoverSummary";

function DecisionForm({ handover, onDone }: { handover: Handover; onDone: () => void }) {
  const [fine, setFine] = useState(String(handover.fineAmount ?? 0));
  const [note, setNote] = useState("");
  const [isSending, setIsSending] = useState(false);
  const hasDeposit = handover.depositAmount > 0;
  const isWithinLimit = Number(fine) >= 0 && Number(fine) <= handover.fineLimit;

  const renterResult = hasDeposit
    ? `Deposit kembali ke penyewa: ${formatRupiah(Math.max(0, handover.depositAmount - Number(fine)))}`
    : `Ditagihkan ke penyewa: ${formatRupiah(Number(fine))}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isConfirmed = await confirmAction({
      title: `Tetapkan denda ${formatRupiah(Number(fine))}?`,
      description: `${handover.itemName}. ${renterResult}. Keputusan ini tidak bisa diubah lagi.`,
      confirmLabel: "Ya, putuskan",
    });
    if (!isConfirmed) return;
    setIsSending(true);
    try {
      await resolveDispute(handover.id, Number(fine), note);
      toast.success("Sengketa diputuskan. Kedua pihak sudah dikabari.");
      onDone();
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-surface-muted pt-5 text-xs">
      <div>
        <label htmlFor={`fine-${handover.id}`} className="mb-1.5 block font-semibold text-ink">
          Denda akhir (Rp), maksimal {formatRupiah(handover.fineLimit)}
        </label>
        <Input
          id={`fine-${handover.id}`}
          type="number"
          required
          min={0}
          max={handover.fineLimit}
          step={1}
          value={fine}
          onChange={(e) => setFine(e.target.value)}
          className="font-mono"
        />
        {isWithinLimit && (
          <p className="mt-1.5 text-ink-muted">
            <strong className="text-ink">{renterResult}</strong>
          </p>
        )}
      </div>
      <div>
        <label htmlFor={`note-${handover.id}`} className="mb-1.5 block font-semibold text-ink">
          Alasan keputusan (dikirim ke kedua pihak)
        </label>
        <textarea
          id={`note-${handover.id}`}
          rows={3}
          required
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
        />
      </div>
      <Button type="submit" disabled={isSending}>
        {isSending ? "Menyimpan..." : "Simpan Keputusan"}
      </Button>
    </form>
  );
}

/** Antrean sengketa untuk Admin. Yang belum diputuskan tampil lebih dulu. */
export default function DisputeQueue() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<DisputePage | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let isStale = false;

    fetchDisputes(page)
      .then((data) => {
        if (isStale) return;
        setResult(data);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });

    return () => {
      isStale = true;
    };
  }, [page, reloadKey]);

  if (error) return <RentalError error={error} redirect="/disputes" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) return <RentalEmpty title="Belum ada sengketa" />;

  const { current_page: current, last_page: last } = result.meta;

  return (
    <>
      {result.data.map((h) => (
        <Card key={h.id} className="space-y-5 p-6">
          <HandoverSummary handover={h} showEvidence={h.status === "SENGKETA"} />
          {h.status === "SENGKETA" && <DecisionForm handover={h} onDone={reload} />}
        </Card>
      ))}
      {last > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs text-ink-muted">
          <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            Sebelumnya
          </Button>
          <span>
            Halaman {current} dari {last}
          </span>
          <Button variant="outline" size="sm" disabled={current >= last} onClick={() => setPage(current + 1)}>
            Berikutnya
          </Button>
        </div>
      )}
    </>
  );
}
