"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { MIN_WITHDRAWAL, requestWithdrawal, type Withdrawal } from "@/lib/owner";

const BANKS = ["BCA", "Mandiri", "BNI", "BRI", "BSI", "CIMB Niaga", "Bank Jago", "SeaBank"];

const LABEL = "mb-1.5 block text-xs font-semibold text-ink";

export default function WithdrawalForm({
  balance,
  lastUsed,
  onRequested,
}: {
  balance: number;
  /** Rekening penarikan terakhir dipakai sebagai isian awal. */
  lastUsed?: Withdrawal;
  onRequested: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [bank, setBank] = useState(lastUsed?.bankName ?? BANKS[0]);
  const [accountNumber, setAccountNumber] = useState(lastUsed?.accountNumber ?? "");
  const [accountName, setAccountName] = useState(lastUsed?.accountName ?? "");
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const canWithdraw = balance >= MIN_WITHDRAWAL;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setIsSending(true);
    try {
      await requestWithdrawal({
        amount: Number(amount),
        bank_name: bank,
        account_number: accountNumber,
        account_name: accountName,
      });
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

      <form onSubmit={handleSubmit}>
        <fieldset disabled={isConfirming || !canWithdraw} className="space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="amount" className={LABEL}>
                Nominal (Rp)
              </label>
              <button
                type="button"
                onClick={() => setAmount(String(balance))}
                className="mb-1.5 text-xs font-semibold text-accent-ink hover:underline disabled:opacity-50"
              >
                Tarik semua
              </button>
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
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bank" className={LABEL}>
                Bank
              </label>
              <select
                id="bank"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="h-10 w-full rounded-xl border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-ink focus:outline-none"
              >
                {[...new Set([...BANKS, bank])].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="account-number" className={LABEL}>
                Nomor rekening
              </label>
              <Input
                id="account-number"
                required
                inputMode="numeric"
                pattern="[0-9]{5,30}"
                title="5 sampai 30 angka, tanpa spasi"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>
          <div>
            <label htmlFor="account-name" className={LABEL}>
              Nama pemilik rekening
            </label>
            <Input
              id="account-name"
              required
              maxLength={150}
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
          </div>
        </fieldset>

        {isConfirming ? (
          <div role="alert" className="mt-5 space-y-3 rounded-xl border border-hairline bg-canvas p-4 text-xs text-ink">
            <p>
              Tarik <strong>{formatRupiah(Number(amount))}</strong> ke {bank} {accountNumber} a.n.{" "}
              {accountName}? Sisa saldo {formatRupiah(balance - Number(amount))}.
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
        {!canWithdraw && (
          <p className="mt-3 text-xs text-ink-muted">
            Penarikan minimal {formatRupiah(MIN_WITHDRAWAL)}. Saldo terisi setelah sewa selesai.
          </p>
        )}
      </form>
    </section>
  );
}
