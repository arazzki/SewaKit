"use client";

import { useState } from "react";
import Badge from "@/components/ui/badge";
import DataTable, { type DataTableColumn } from "@/components/ui/data-table";
import SearchInput from "@/components/ui/search-input";
import { formatRupiah } from "@/lib/format";
import { WITHDRAWAL_STATUS, type WalletCredit, type Withdrawal } from "@/lib/owner";
import { formatDateTime } from "@/lib/rentals";

type Filter = "all" | "in" | "out";

interface Entry {
  code: string;
  direction: "in" | "out";
  description: string;
  detail: string | null;
  amount: number;
  status: { label: string; variant: "available" | "hold" | "danger" };
  createdAt: string;
}

const fromCredit = (credit: WalletCredit): Entry => ({
  code: `${credit.type === "FINE" ? "DENDA" : "SEWA"}-${credit.rentalId}`,
  direction: "in",
  description:
    credit.type === "FINE"
      ? `Denda ${credit.itemName}`
      : credit.rentalStatus === "SELESAI"
        ? `Sewa ${credit.itemName}`
        : `Kompensasi pembatalan ${credit.itemName}`,
  detail: null,
  amount: credit.amount,
  status: { label: "Masuk", variant: "available" },
  createdAt: credit.createdAt,
});

const fromWithdrawal = (withdrawal: Withdrawal): Entry => ({
  code: `TARIK-${withdrawal.id}`,
  direction: "out",
  description: `Penarikan ke ${withdrawal.bankName} •••• ${withdrawal.accountNumber.slice(-4)}`,
  detail: withdrawal.rejectReason && `Alasan ditolak: ${withdrawal.rejectReason}`,
  amount: withdrawal.amount,
  status: WITHDRAWAL_STATUS[withdrawal.status],
  createdAt: withdrawal.createdAt,
});

const COLUMNS: DataTableColumn<Entry>[] = [
  {
    key: "code",
    header: "Kode",
    render: (entry) => <span className="font-mono font-semibold">{entry.code}</span>,
  },
  {
    key: "date",
    header: "Tanggal",
    render: (entry) => (
      <span className="whitespace-nowrap font-mono text-ink-muted">
        {formatDateTime(entry.createdAt)}
      </span>
    ),
  },
  {
    key: "description",
    header: "Rincian",
    render: (entry) => (
      <>
        <p className="font-medium">{entry.description}</p>
        {entry.detail && <p className="mt-0.5 text-danger">{entry.detail}</p>}
      </>
    ),
  },
  {
    key: "amount",
    header: "Nominal",
    align: "right",
    render: (entry) => (
      <span
        className={`whitespace-nowrap font-mono font-bold ${entry.direction === "in" ? "text-forest" : "text-ink"}`}
      >
        {entry.direction === "in" ? "+" : "-"}
        {formatRupiah(entry.amount)}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (entry) => (
      <Badge variant={entry.status.variant} dot>
        {entry.status.label}
      </Badge>
    ),
  },
];

export default function WalletHistory({
  credits,
  withdrawals,
}: {
  credits: WalletCredit[];
  withdrawals: Withdrawal[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const entries = [...credits.map(fromCredit), ...withdrawals.map(fromWithdrawal)].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const keyword = query.trim().toLowerCase();
  const visible = entries.filter(
    (entry) =>
      (filter === "all" || entry.direction === filter) &&
      [entry.code, entry.description, entry.status.label].some((text) =>
        text.toLowerCase().includes(keyword),
      ),
  );

  return (
    <DataTable
      columns={COLUMNS}
      data={visible}
      rowKey={(entry) => entry.code}
      emptyTitle={entries.length === 0 ? "Belum ada riwayat" : undefined}
      emptyDescription={
        entries.length === 0 ? "Saldo terisi otomatis setelah sewa selesai." : undefined
      }
      toolbar={
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-sm font-bold text-ink">Riwayat Saldo</h2>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Cari kode atau rincian"
              className="sm:w-72"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              aria-label="Filter riwayat"
              className="h-10 rounded-xl border border-hairline bg-surface px-3 text-xs font-medium text-ink focus:border-ink focus:outline-none"
            >
              <option value="all">Semua</option>
              <option value="in">Uang masuk</option>
              <option value="out">Penarikan</option>
            </select>
          </div>
        </div>
      }
      footer={`Menampilkan ${visible.length} dari ${entries.length} catatan.`}
    />
  );
}
