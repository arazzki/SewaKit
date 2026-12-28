"use client";

import { useEffect, useState } from "react";
import { Activity, Package, Users, Wallet } from "lucide-react";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import { fetchAdminSummary, type AdminSummary } from "@/lib/admin";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";

/** Titik COD teramai yang ditampilkan. */
const TOP_LOCATIONS = 4;

export default function DashboardSummary() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isStale = false;
    fetchAdminSummary()
      .then((result) => {
        if (isStale) return;
        setSummary(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });
    return () => {
      isStale = true;
    };
  }, [reloadKey]);

  if (error) {
    return (
      <RentalError
        error={error}
        redirect="/admin/dashboard"
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }
  if (!summary) return <RentalLoading />;

  const { users, items, rentals, heldFunds, codLocations } = summary;
  const totalCod = codLocations.reduce((sum, row) => sum + row.count, 0);

  const stats = [
    {
      name: "Mahasiswa terdaftar",
      value: String(users.total),
      note: `+${users.newThisWeek} dalam 7 hari`,
      icon: Users,
    },
    {
      name: "Barang terdaftar",
      value: String(items.total),
      note: `${items.active} tampil di katalog`,
      icon: Package,
    },
    {
      name: "Sewa berjalan",
      value: String(rentals.active),
      note: `${rentals.overdue} terlambat`,
      isWarning: rentals.overdue > 0,
      icon: Activity,
    },
    {
      name: "Dana ditahan",
      value: formatRupiah(heldFunds),
      note: "sewa + deposit",
      icon: Wallet,
    },
  ];

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ name, value, note, isWarning, icon: Icon }) => (
          <div
            key={name}
            className="flex flex-col justify-between rounded-2xl border border-hairline bg-surface p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">{name}</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-surface-muted bg-canvas text-ink">
                <Icon className="size-4" />
              </div>
            </div>
            <p className="font-mono text-2xl font-bold text-ink">{value}</p>
            <p className={`mt-1 text-xs ${isWarning ? "font-semibold text-danger" : "text-ink-subtle"}`}>
              {note}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6">
        <h2 className="text-sm font-bold text-ink sm:text-base">Titik COD Teramai</h2>
        <p className="mb-4 mt-0.5 text-xs text-ink-subtle">
          Serah terima dalam 30 hari terakhir
        </p>
        {codLocations.length === 0 ? (
          <p className="py-4 text-sm text-ink-muted">Belum ada serah terima.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {codLocations.slice(0, TOP_LOCATIONS).map(({ location, count }) => {
              const share = Math.round((count / totalCod) * 100);
              return (
                <div
                  key={location}
                  className="flex flex-col justify-between rounded-xl border border-surface-muted bg-surface-subtle p-3.5"
                >
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-bold text-ink">{location}</span>
                    <span className="font-mono font-bold text-accent-ink">{share}%</span>
                  </div>
                  <div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div style={{ width: `${share}%` }} className="h-full rounded-full bg-ink" />
                    </div>
                    <span className="mt-1.5 block font-mono text-xs text-ink-subtle">
                      {count} serah terima
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
