"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, TrendingUp, Wallet } from "lucide-react";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { fetchWallet, type WalletData } from "@/lib/owner";
import WalletHistory from "./WalletHistory";
import WeeklyIncome from "./WeeklyIncome";
import WithdrawalForm from "./WithdrawalForm";

export default function WalletPanel() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let isStale = false;
    fetchWallet()
      .then((result) => {
        if (isStale) return;
        setWallet(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  if (error) return <RentalError error={error} redirect="/owner/wallet" onRetry={reload} />;
  if (!wallet) return <RentalLoading />;

  const { summary, credits, withdrawals, week, bankAccount } = wallet;
  const stats = [
    { label: "Total pendapatan", value: summary.totalEarned, icon: TrendingUp },
    { label: "Penarikan diproses", value: summary.pendingWithdrawal, icon: Clock },
    { label: "Sudah ditransfer", value: summary.totalWithdrawn, icon: CheckCircle2 },
  ];

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-ink bg-ink p-5 text-canvas">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-inverse-subtle">Saldo bisa ditarik</span>
            <Wallet className="size-4" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold sm:text-3xl">
            {formatRupiah(summary.balance)}
          </p>
        </div>
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between text-ink-subtle">
              <span className="text-xs font-semibold">{label}</span>
              <Icon className="size-4" />
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-ink">{formatRupiah(value)}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <WithdrawalForm balance={summary.balance} bankAccount={bankAccount} onRequested={reload} />
        <WeeklyIncome week={week} />
      </div>

      <WalletHistory credits={credits} withdrawals={withdrawals} />
    </>
  );
}
