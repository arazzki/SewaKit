"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import {
  WITHDRAWAL_STATUS,
  approveWithdrawal,
  fetchWithdrawalQueue,
  rejectWithdrawal,
  type Withdrawal,
  type WithdrawalPage,
} from "@/lib/owner";
import { formatDateTime } from "@/lib/rentals";

function Decision({ withdrawal, onDone }: { withdrawal: Withdrawal; onDone: () => void }) {
  const [mode, setMode] = useState<"approve" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    try {
      if (mode === "approve") await approveWithdrawal(withdrawal.id);
      else await rejectWithdrawal(withdrawal.id, reason);
      toast.success(
        mode === "approve" ? "Penarikan ditandai sudah ditransfer." : "Penarikan ditolak, saldo dikembalikan.",
      );
      onDone();
    } catch (error) {
      toast.error(toApiError(error).message);
      setIsSending(false);
    }
  };

  if (!mode) {
    return (
      <div className="flex gap-2 border-t border-surface-muted pt-4">
        <Button size="sm" variant="forest" onClick={() => setMode("approve")}>
          <Check className="size-3.5" />
          Sudah Ditransfer
        </Button>
        <Button size="sm" variant="danger" onClick={() => setMode("reject")}>
          <X className="size-3.5" />
          Tolak
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-surface-muted pt-4 text-xs">
      {mode === "approve" ? (
        <p className="text-ink">
          Pastikan {formatRupiah(withdrawal.amount)} sudah Anda transfer. Aplikasi tidak mengirim
          uangnya, dan keputusan ini tidak bisa dibatalkan.
        </p>
      ) : (
        <Input
          autoFocus
          required
          maxLength={500}
          aria-label="Alasan penolakan"
          placeholder="Alasan penolakan, dikirim ke pemilik"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant={mode === "approve" ? "forest" : "danger-solid"} disabled={isSending}>
          {mode === "approve" ? <Check className="size-3.5" /> : <X className="size-3.5" />}
          {isSending ? "Menyimpan..." : mode === "approve" ? "Ya, sudah ditransfer" : "Tolak penarikan"}
        </Button>
        <Button size="sm" variant="outline" disabled={isSending} onClick={() => setMode(null)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

/** Yang belum diproses tampil lebih dulu. */
export default function WithdrawalQueue() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<WithdrawalPage | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let isStale = false;
    fetchWithdrawalQueue(page)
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

  if (error) return <RentalError error={error} redirect="/admin/withdrawals" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) return <RentalEmpty title="Belum ada penarikan" />;

  const { current_page: current, last_page: last } = result.meta;

  return (
    <>
      {result.data.map((w) => (
        <Card key={w.id} className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-2xl font-bold text-ink">{formatRupiah(w.amount)}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {w.ownerName} · diajukan {formatDateTime(w.createdAt)}
              </p>
            </div>
            <Badge variant={WITHDRAWAL_STATUS[w.status].variant} dot>
              {WITHDRAWAL_STATUS[w.status].label}
            </Badge>
          </div>
          <p className="text-sm text-ink">
            {w.bankName} <span className="font-mono font-semibold">{w.accountNumber}</span> a.n.{" "}
            {w.accountName}
          </p>
          {w.rejectReason && <p className="text-xs text-danger">Alasan ditolak: {w.rejectReason}</p>}
          {w.status === "pending" && <Decision withdrawal={w} onDone={reload} />}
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
