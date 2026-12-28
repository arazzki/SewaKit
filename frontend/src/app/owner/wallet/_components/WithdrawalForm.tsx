"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Info, Landmark } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { MIN_WITHDRAWAL, requestWithdrawal, type BankAccount } from "@/lib/owner";

const ACCOUNT_SETTINGS = "/profile#rekening";

export default function WithdrawalForm({
  balance,
  bankAccount,
  onRequested,
}: {
  balance: number;
  /** Diatur di Profil. `null` kalau belum pernah diisi. */
  bankAccount: BankAccount | null;
  onRequested: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const hasBalance = balance >= MIN_WITHDRAWAL;
  const canWithdraw = hasBalance && bankAccount !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccount) return;
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setIsSending(true);
    try {
      await requestWithdrawal(Number(amount), bankAccount);
      toast.success("Penarikan diajukan. Admin akan mentransfer ke rekening Anda.");
      setAmount("");
      onRequested();
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsConfirming(false);
    setIsSending(false);
  };

  return (
    <section className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-7">
      <h2 className="mb-5 border-b border-surface-muted pb-3.5 text-base font-bold text-ink">
        Tarik Dana ke Rekening
      </h2>

      {!hasBalance && (
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-warning-border bg-warning-subtle p-3.5 text-xs leading-relaxed text-warning-ink">
          <Info className="mt-px size-4 shrink-0" />
          <span>
            Saldo Anda belum bisa ditarik. Minimal penarikan {formatRupiah(MIN_WITHDRAWAL)}, dan saldo
            terisi setelah sewa barang Anda selesai.
          </span>
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas p-4">
        <div className="flex min-w-0 items-center gap-3">
          <Landmark className="size-5 shrink-0 text-ink-subtle" />
          <div className="min-w-0 text-xs">
            <p className="text-ink-subtle">Rekening tujuan</p>
            {bankAccount ? (
              <p className="mt-0.5 break-words font-semibold text-ink">
                {bankAccount.bankName} <span className="font-mono">{bankAccount.accountNumber}</span> a.n.{" "}
                {bankAccount.accountName}
              </p>
            ) : (
              <p className="mt-0.5 font-semibold text-ink">Belum diatur</p>
            )}
          </div>
        </div>
        {!isConfirming && (
          <Link href={ACCOUNT_SETTINGS} className="text-xs font-semibold text-accent-ink hover:underline">
            {bankAccount ? "Ubah" : "Atur rekening"}
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={isConfirming || !canWithdraw}>
          <div className="flex items-center justify-between">
            <label htmlFor="amount" className="mb-1.5 block text-xs font-semibold text-ink">
              Nominal (Rp)
            </label>
            {canWithdraw && (
              <button
                type="button"
                onClick={() => setAmount(String(balance))}
                className="mb-1.5 text-xs font-semibold text-accent-ink hover:underline disabled:text-ink-subtle disabled:no-underline"
              >
                Tarik semua
              </button>
            )}
          </div>
          <Input
            id="amount"
            type="number"
            required
            min={MIN_WITHDRAWAL}
            max={balance}
            step={1}
            placeholder="100000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="font-mono"
          />
        </fieldset>

        {isConfirming && bankAccount ? (
          <div role="alert" className="mt-5 space-y-3 rounded-xl border border-hairline bg-canvas p-4 text-xs text-ink">
            <p>
              Tarik <strong>{formatRupiah(Number(amount))}</strong> ke {bankAccount.bankName}{" "}
              {bankAccount.accountNumber} a.n. {bankAccount.accountName}? Sisa saldo{" "}
              {formatRupiah(balance - Number(amount))}.
            </p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={isSending}>
                {isSending ? "Mengirim..." : "Ya, tarik"}
              </Button>
              <Button variant="outline" size="sm" disabled={isSending} onClick={() => setIsConfirming(false)}>
                Batal
              </Button>
            </div>
          </div>
        ) : (
          <Button type="submit" size="lg" disabled={!canWithdraw} className="mt-5 w-full">
            Ajukan Penarikan
            <ArrowUpRight className="size-4" />
          </Button>
        )}
        {hasBalance && !bankAccount && (
          <p className="mt-3 text-xs text-ink-muted">Atur rekening tujuan dulu sebelum menarik dana.</p>
        )}
      </form>
    </section>
  );
}
