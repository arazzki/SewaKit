"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import { RENTAL_STATUS } from "@/components/rentals/RentalStatusBadge";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import DataTable, { type DataTableColumn } from "@/components/ui/data-table";
import { fetchAdminRentals, type AdminRental, type AdminRentalPage } from "@/lib/admin";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { formatDateTime, type RentalStatus } from "@/lib/rentals";

const FILTERS: { label: string; statuses: readonly RentalStatus[] }[] = [
  { label: "Semua", statuses: [] },
  { label: "Menunggu", statuses: ["MENUNGGU_PERSETUJUAN", "DISETUJUI_MENUNGGU_BAYAR"] },
  { label: "Siap COD", statuses: ["SIAP_COD"] },
  { label: "Disewa", statuses: ["DISEWA", "MENUNGGU_KONFIRMASI_PENGEMBALIAN"] },
  { label: "Sengketa", statuses: ["SENGKETA", "LAPORAN_NO_SHOW"] },
  { label: "Selesai", statuses: ["SELESAI"] },
  {
    label: "Batal",
    statuses: ["DITOLAK", "DIBATALKAN_MANUAL", "BATAL_OTOMATIS_SISTEM", "BATAL_NO_SHOW"],
  },
];

const COLUMNS: DataTableColumn<AdminRental>[] = [
  {
    key: "id",
    header: "ID Sewa",
    render: (rental) => <span className="font-mono font-bold">#{rental.id}</span>,
  },
  {
    key: "renter",
    header: "Penyewa",
    render: (rental) => (
      <>
        <p className="font-semibold">{rental.renterName}</p>
        {rental.renterNim && (
          <span className="font-mono text-ink-subtle">NIM {rental.renterNim}</span>
        )}
      </>
    ),
  },
  {
    key: "item",
    header: "Barang",
    render: (rental) => (
      <>
        <p>{rental.itemName}</p>
        <span className="text-ink-subtle">Pemilik: {rental.ownerName}</span>
      </>
    ),
  },
  {
    key: "cod",
    header: "Titik COD",
    render: (rental) => (
      <span className="inline-flex items-center gap-1 text-ink-muted">
        <MapPin className="size-3 shrink-0 text-accent" />
        {rental.codLocation}
      </span>
    ),
  },
  {
    key: "total",
    header: "Sewa + Deposit",
    align: "right",
    render: (rental) => (
      <span className="font-mono font-semibold">{formatRupiah(rental.total)}</span>
    ),
  },
  {
    key: "date",
    header: "Diajukan",
    render: (rental) => (
      <span className="whitespace-nowrap font-mono text-ink-muted">
        {formatDateTime(rental.createdAt)}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (rental) => (
      <Badge variant={RENTAL_STATUS[rental.status].variant} dot>
        {RENTAL_STATUS[rental.status].label}
      </Badge>
    ),
  },
];

export default function RentalAudit() {
  const [query, setQuery] = useState({ filter: FILTERS[0], page: 1 });
  const [result, setResult] = useState<AdminRentalPage | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let isStale = false;
    fetchAdminRentals(query.filter.statuses, query.page)
      .then((page) => {
        if (isStale) return;
        setResult(page);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [query]);

  if (error) {
    return (
      <RentalError
        error={error}
        redirect="/admin/dashboard"
        onRetry={() => setQuery({ ...query })}
      />
    );
  }
  if (!result) return <RentalLoading />;

  const { current_page: page, last_page: lastPage, total } = result.meta;

  return (
    <DataTable
      columns={COLUMNS}
      data={result.data}
      rowKey={(rental) => rental.id}
      emptyTitle="Belum ada transaksi"
      emptyDescription="Sewa dengan status ini akan muncul di sini."
      toolbar={
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <h2 className="text-base font-bold text-ink">Semua Transaksi Sewa</h2>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                aria-pressed={query.filter === filter}
                onClick={() => setQuery({ filter, page: 1 })}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  query.filter === filter
                    ? "border-ink bg-ink text-canvas"
                    : "border-hairline bg-surface-subtle text-ink-muted hover:border-ink hover:text-ink"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <span>
            {total} transaksi{lastPage > 1 && `, halaman ${page} dari ${lastPage}`}
          </span>
          {lastPage > 1 && (
            <div className="flex gap-2">
              <Button
                size="xs"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setQuery({ ...query, page: page - 1 })}
              >
                Sebelumnya
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={page >= lastPage}
                onClick={() => setQuery({ ...query, page: page + 1 })}
              >
                Berikutnya
              </Button>
            </div>
          )}
        </div>
      }
    />
  );
}
