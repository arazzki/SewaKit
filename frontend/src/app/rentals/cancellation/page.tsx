"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, RotateCcw, ShieldAlert, Timer } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import RentalOutcome from "@/components/rentals/RentalOutcome";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { useRentals } from "@/components/rentals/useRentals";
import { activeDeadline, type Rental, type RentalStatus } from "@/lib/rentals";
import CancelForm from "./_components/CancelForm";
import NoShowForm from "./_components/NoShowForm";

const ACTIVE: readonly RentalStatus[] = [
  "MENUNGGU_PERSETUJUAN",
  "DISETUJUI_MENUNGGU_BAYAR",
  "SIAP_COD",
];
const REPORTED: readonly RentalStatus[] = ["LAPORAN_NO_SHOW"];
const CANCELLED: readonly RentalStatus[] = [
  "DIBATALKAN_MANUAL",
  "BATAL_OTOMATIS_SISTEM",
  "BATAL_NO_SHOW",
];

const TABS = [
  { key: "cancel", label: "Batalkan Pesanan", icon: RotateCcw },
  { key: "history", label: "Batas Waktu & Riwayat", icon: Timer },
  { key: "noshow", label: "Lapor Tidak Hadir COD", icon: ShieldAlert },
] as const;

/** Sewa sebagai penyewa dan sebagai pemilik, digabung jadi satu daftar. */
function useAllRentals(statuses: readonly RentalStatus[]) {
  const asRenter = useRentals("RENTER", statuses);
  const asOwner = useRentals("OWNER", statuses);

  return {
    rentals: [...asRenter.rentals, ...asOwner.rentals].sort((a, b) => b.id - a.id),
    isLoading: asRenter.isLoading || asOwner.isLoading,
    error: asRenter.error ?? asOwner.error,
    hasMore: asRenter.hasMore || asOwner.hasMore,
    isLoadingMore: asRenter.isLoadingMore || asOwner.isLoadingMore,
    loadMore: () => {
      if (asRenter.hasMore) asRenter.loadMore();
      if (asOwner.hasMore) asOwner.loadMore();
    },
    refresh: () => {
      asRenter.refresh();
      asOwner.refresh();
    },
  };
}

function RentalCard({ rental }: { rental: Rental }) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs font-bold text-ink">
          #{rental.id}
        </span>
        <RentalStatusBadge rental={rental} />
      </div>
      <h2 className="mb-2 text-base font-bold text-ink">{rental.itemName}</h2>
      <p className="text-xs text-ink-muted">
        Penyewa: <strong className="text-ink">{rental.renterName}</strong> • Pemilik:{" "}
        <strong className="text-ink">{rental.ownerName}</strong>
      </p>
      <RentalOutcome rental={rental} />
      {rental.status === "LAPORAN_NO_SHOW" && (
        <Button href={`/rentals/${rental.id}`} variant="outline" size="sm" className="mt-3">
          Lihat Laporan
        </Button>
      )}
    </div>
  );
}

function CancellationContent() {
  const requestedId = Number(useSearchParams().get("rental")) || null;
  const active = useAllRentals(ACTIVE);
  const reported = useAllRentals(REPORTED);
  const cancelled = useAllRentals(CANCELLED);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("cancel");
  const [notice, setNotice] = useState<string | null>(null);

  // Pemilik menolak pengajuan baru lewat halaman permohonan, bukan membatalkannya di sini.
  const cancellable = active.rentals.filter(
    (r) => r.viewerRole === "RENTER" || r.status !== "MENUNGGU_PERSETUJUAN",
  );
  const readyForCod = active.rentals.filter((r) => r.status === "SIAP_COD");
  const history = [
    ...reported.rentals,
    ...active.rentals.filter((r) => activeDeadline(r) !== null),
    ...cancelled.rentals,
  ];

  const refresh = () => {
    active.refresh();
    reported.refresh();
    cancelled.refresh();
  };
  const handleDone = (message: string) => {
    setNotice(message);
    refresh();
  };

  const isLoading = active.isLoading || reported.isLoading || cancelled.isLoading;
  const error = active.error ?? reported.error ?? cancelled.error;
  const hasMore = active.hasMore || (tab === "history" && (reported.hasMore || cancelled.hasMore));

  return (
    <main className="page-container flex-1 py-8">
      {notice && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-forest/25 bg-forest-subtle px-5 py-3.5 text-xs font-medium text-forest"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-bold underline"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2 border-b border-hairline pb-4">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
              tab === key
                ? "bg-ink text-canvas"
                : "border border-hairline bg-surface text-ink-muted hover:border-ink hover:text-ink"
            }`}
          >
            <Icon className="size-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {isLoading && <RentalLoading />}
      {!isLoading && error && (
        <RentalError
          error={error}
          redirect={requestedId ? `/rentals/cancellation?rental=${requestedId}` : "/rentals/cancellation"}
          onRetry={refresh}
        />
      )}

      {!isLoading && !error && (
        <>
          {tab === "cancel" &&
            (cancellable.length > 0 ? (
              <CancelForm
                rentals={cancellable}
                initialId={requestedId}
                onDone={handleDone}
                onConflict={refresh}
              />
            ) : (
              <RentalEmpty title="Tidak ada pesanan yang bisa dibatalkan" />
            ))}

          {tab === "history" &&
            (history.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {history.map((rental) => (
                  <RentalCard key={rental.id} rental={rental} />
                ))}
              </div>
            ) : (
              <RentalEmpty title="Belum ada riwayat pembatalan">
                Pesanan yang melewati batas waktu dibatalkan otomatis dan muncul di sini.
              </RentalEmpty>
            ))}

          {tab === "noshow" &&
            (readyForCod.length > 0 ? (
              <NoShowForm
                rentals={readyForCod}
                initialId={requestedId}
                onDone={handleDone}
                onConflict={refresh}
              />
            ) : (
              <RentalEmpty title="Tidak ada pesanan yang siap COD">
                Laporan hanya untuk pesanan yang sudah lunas dan menunggu serah terima.
              </RentalEmpty>
            ))}

          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                disabled={active.isLoadingMore || reported.isLoadingMore || cancelled.isLoadingMore}
                onClick={() => {
                  if (active.hasMore) active.loadMore();
                  if (tab === "history" && reported.hasMore) reported.loadMore();
                  if (tab === "history" && cancelled.hasMore) cancelled.loadMore();
                }}
              >
                Muat Lebih Banyak Pesanan
              </Button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default function CancellationAndNoShowPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title="Pembatalan & Tidak Hadir"
        actions={
          <>
            <Link
              href="/rentals/request"
              className="rounded-xl border border-hairline bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-surface-muted"
            >
              ← Ajukan Sewa
            </Link>
            <Link
              href="/disputes"
              className="rounded-xl border border-ink bg-ink px-3.5 py-2 text-xs font-semibold text-canvas transition hover:bg-ink-muted hover:border-ink-muted"
            >
              Deposit &amp; Klaim →
            </Link>
          </>
        }
      />

      <Suspense
        fallback={
          <div className="page-container flex-1 py-12 text-xs text-ink-subtle">
            Memuat data pembatalan...
          </div>
        }
      >
        <CancellationContent />
      </Suspense>
    </div>
  );
}
