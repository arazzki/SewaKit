"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, RefreshCw } from "lucide-react";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Pagination from "@/components/ui/pagination";
import { fetchFailedRefunds, refundManually, retryRefund, type FailedRefund } from "@/lib/admin";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { useAdminQueue } from "../../_components/useAdminQueue";

function Actions({ refund, onDone }: { refund: FailedRefund; onDone: () => void }) {
  const [isManual, setIsManual] = useState(false);
  const [note, setNote] = useState("");
  const [isSending, setIsSending] = useState(false);

  const send = async (request: Promise<unknown>, message: string) => {
    setIsSending(true);
    try {
      await request;
      toast.success(message);
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onDone();
  };

  if (!isManual) {
    return (
      <div className="flex flex-wrap gap-2 border-t border-surface-muted pt-4">
        <Button
          size="sm"
          disabled={isSending}
          onClick={() => send(retryRefund(refund.id), "Pengembalian dikirim ulang lewat Xendit.")}
        >
          <RefreshCw className={`size-3.5 ${isSending ? "animate-spin" : ""}`} />
          {isSending ? "Mengirim..." : "Coba Lagi"}
        </Button>
        <Button size="sm" variant="outline" disabled={isSending} onClick={() => setIsManual(true)}>
          Sudah Dikirim Manual
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send(refundManually(refund.id, note), "Pengembalian manual dicatat.");
      }}
      className="space-y-3 border-t border-surface-muted pt-4 text-xs"
    >
      <p className="text-ink">
        Pastikan {formatRupiah(refund.amount)} sudah Anda kirim. Aplikasi tidak mengirim uangnya, dan
        catatan ini tidak bisa dibatalkan.
      </p>
      <Input
        autoFocus
        required
        maxLength={500}
        aria-label="Keterangan pengiriman"
        placeholder="Contoh: transfer BCA, 28 Desember"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="forest" disabled={isSending}>
          <Check className="size-3.5" />
          {isSending ? "Menyimpan..." : "Ya, sudah dikirim"}
        </Button>
        <Button size="sm" variant="outline" disabled={isSending} onClick={() => setIsManual(false)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

/** Pengembalian dana yang ditolak Xendit. */
export default function RefundQueue() {
  const { result, error, setPage, reload } = useAdminQueue(fetchFailedRefunds);

  if (error) return <RentalError error={error} redirect="/admin/refunds" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) return <RentalEmpty title="Tidak ada refund yang gagal" />;

  return (
    <>
      {result.data.map((refund) => (
        <Card key={refund.id} className="space-y-4 p-6">
          <div>
            <p className="font-mono text-2xl font-bold text-ink">{formatRupiah(refund.amount)}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Pesanan #{refund.rentalId} · {refund.itemName}
            </p>
          </div>
          <p className="break-words text-sm text-ink">
            <strong>{refund.renterName}</strong> · {refund.renterEmail} ·{" "}
            {refund.renterPhone ?? "nomor belum diisi"}
          </p>
          <p className="break-words text-xs text-danger">Alasan gagal: {refund.reason}</p>
          <Actions refund={refund} onDone={reload} />
        </Card>
      ))}
      <Pagination current={result.meta.current_page} last={result.meta.last_page} onChange={setPage} />
    </>
  );
}
