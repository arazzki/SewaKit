"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Pagination from "@/components/ui/pagination";
import { toApiError } from "@/lib/api";
import { fetchUnpaidFines, waiveFine, type FineBill } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { formatDateTime } from "@/lib/rentals";
import { useAdminQueue } from "../../_components/useAdminQueue";

function Waive({ bill, onDone }: { bill: FineBill; onDone: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isSending, setIsSending] = useState(false);

  if (!isOpen) {
    return (
      <Button size="sm" variant="danger" onClick={() => setIsOpen(true)}>
        <X className="size-3.5" />
        Hapus Tagihan
      </Button>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setIsSending(true);
        try {
          await waiveFine(bill.id, reason);
          toast.success("Tagihan dihapus. Kedua pihak sudah dikabari.");
        } catch (error) {
          toast.error(toApiError(error).message);
        }
        setIsSending(false);
        onDone();
      }}
      className="space-y-3 border-t border-surface-muted pt-4 text-xs"
    >
      <p className="text-ink">
        {bill.renterName} tidak perlu membayar lagi, dan {formatRupiah(bill.amount)} tidak masuk ke
        saldo {bill.ownerName}. Ini tidak bisa dibatalkan.
      </p>
      <Input
        autoFocus
        required
        minLength={10}
        maxLength={500}
        aria-label="Alasan penghapusan, dikirim ke kedua pihak"
        placeholder="Alasan, dikirim ke kedua pihak"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger-solid" disabled={isSending}>
          {isSending ? "Menghapus..." : "Ya, hapus"}
        </Button>
        <Button size="sm" variant="outline" disabled={isSending} onClick={() => setIsOpen(false)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

/** Tagihan denda yang belum lunas, mulai dari yang paling lama. */
export default function FineQueue() {
  const { result, error, setPage, reload } = useAdminQueue(fetchUnpaidFines);

  if (error) return <RentalError error={error} redirect="/admin/fines" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) return <RentalEmpty title="Tidak ada tagihan yang belum lunas" />;

  return (
    <>
      {result.data.map((bill) => (
        <Card key={bill.id} className="space-y-4 p-6">
          <div>
            <p className="font-mono text-2xl font-bold text-ink">{formatRupiah(bill.amount)}</p>
            <p className="mt-1 break-words text-xs text-ink-muted">
              Pesanan #{bill.rentalId} · {bill.itemName} · sejak {formatDateTime(bill.createdAt)}
            </p>
          </div>
          <p className="break-words text-sm text-ink">
            Penyewa: <strong>{bill.renterName}</strong> · Pemilik: <strong>{bill.ownerName}</strong>
          </p>
          <Waive bill={bill} onDone={reload} />
        </Card>
      ))}
      <Pagination current={result.meta.current_page} last={result.meta.last_page} onChange={setPage} />
    </>
  );
}
