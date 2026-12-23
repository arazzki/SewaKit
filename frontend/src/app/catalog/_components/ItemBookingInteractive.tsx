"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ShieldCheck,
  ArrowUpRight,
  Clock,
  CreditCard,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getItemAvailability,
  offlineAvailability,
  toMonthKey,
  type AvailabilityDay,
  type CatalogListItem,
} from "@/lib/catalog";
import { formatRupiah } from "@/lib/format";

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
/** Berapa bulan ke depan yang bisa dilihat di kalender. */
const MONTHS_AHEAD = 5;

function shiftMonth(month: string, delta: number): string {
  const [year, monthIndex] = month.split("-").map(Number);
  return toMonthKey(new Date(year, monthIndex - 1 + delta, 1));
}

function monthLabel(month: string): string {
  const [year, monthIndex] = month.split("-").map(Number);
  return `${MONTH_NAMES[monthIndex - 1]} ${year}`;
}

type CalendarState = {
  month: string;
  days: AvailabilityDay[];
  source: "api" | "offline";
};

/**
 * Kalender ketersediaan per bulan dari GET /api/catalog/items/{id}/availability.
 * Kalau backend tidak bisa dihubungi, jadwal contoh dari dummyItems yang dipakai.
 */
export function AvailabilityCalendar({ itemId }: { itemId: string }) {
  // Tanggal hari ini baru diketahui di browser, jadi bulan awal diisi setelah komponen tampil.
  const [currentMonth, setCurrentMonth] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<CalendarState | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    const thisMonth = toMonthKey(new Date());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tanggal hanya tersedia di browser
    setCurrentMonth(thisMonth);
    setMonth(thisMonth);
  }, []);

  useEffect(() => {
    if (!month) return;
    let cancelled = false;
    getItemAvailability(itemId, month)
      .then((days) => {
        if (!cancelled) setCalendar({ month, days, source: "api" });
      })
      .catch(() => {
        if (!cancelled) {
          setCalendar({ month, days: offlineAvailability(itemId, month, new Date()), source: "offline" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [itemId, month]);

  const isLoading = !calendar || calendar.month !== month;
  const days = calendar?.days ?? [];
  const firstDate = days[0]?.date;
  const leadingBlanks = firstDate ? new Date(`${firstDate}T00:00:00`).getDay() : 0;
  const selectedDay = days.find((d) => d.date === selectedDate) ?? null;

  const canGoBack = !!month && !!currentMonth && month > currentMonth;
  const canGoForward =
    !!month && !!currentMonth && month < shiftMonth(currentMonth, MONTHS_AHEAD);

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-surface-muted pb-3.5">
        <div className="flex items-center gap-2">
          <Calendar className="size-4 text-accent" />
          <h2 className="text-sm font-bold text-ink">
            Kalender Ketersediaan{month ? ` - ${monthLabel(month)}` : ""}
          </h2>
          <div className="ml-1 flex items-center gap-1">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              disabled={!canGoBack}
              onClick={() => month && setMonth(shiftMonth(month, -1))}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              disabled={!canGoForward}
              onClick={() => month && setMonth(shiftMonth(month, 1))}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-hairline text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-forest/30 bg-forest-subtle" />
            Tersedia
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-warning-border bg-warning-subtle" />
            Hold 24J
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-hairline bg-surface-muted" />
            Disewa
          </span>
        </div>
      </div>

      {/* Weekday Header */}
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center font-mono text-xs font-semibold uppercase text-ink-subtle">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Days Matrix */}
      {isLoading && days.length === 0 ? (
        <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
      ) : (
        <div
          className={`grid grid-cols-7 gap-1.5 transition-opacity ${isLoading ? "opacity-50" : ""}`}
        >
          {Array.from({ length: leadingBlanks }, (_, idx) => (
            <div key={`blank-${idx}`} aria-hidden />
          ))}
          {days.map((day) => {
            const isPast = day.status === "past";
            const isSelected = selectedDate === day.date;

            let toneClass =
              "border-forest/20 bg-forest-subtle/60 text-forest hover:border-forest";
            if (isPast) {
              toneClass =
                "border-surface-muted bg-canvas/60 text-ink-inverse-subtle cursor-default";
            } else if (day.status === "booked") {
              toneClass =
                "border-hairline bg-surface-muted text-ink-subtle line-through";
            } else if (day.status === "hold") {
              toneClass = "border-warning-border bg-warning-subtle text-warning-ink";
            }

            if (isSelected && !isPast) {
              toneClass += " ring-2 ring-ink font-bold";
            }

            return (
              <button
                key={day.date}
                type="button"
                disabled={isPast}
                onClick={() => setSelectedDate(day.date)}
                className={`flex h-10 flex-col items-center justify-center rounded-lg border font-mono text-xs transition ${toneClass}`}
              >
                <span>{String(day.day).padStart(2, "0")}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-muted bg-surface-subtle px-3.5 py-2.5 text-xs">
        {selectedDay && month ? (
          <>
            <span className="font-mono text-ink-muted">
              Tanggal dipilih:{" "}
              <strong className="text-ink">
                {selectedDay.day} {monthLabel(month)}
              </strong>
            </span>
            {selectedDay.status === "available" ? (
              <span className="font-mono font-semibold text-forest">
                Status: Siap Dibooking (Hold 24J Tersedia)
              </span>
            ) : (
              <span className="font-mono font-semibold text-accent">
                Status: {selectedDay.note ?? (selectedDay.status === "hold" ? "Hold 24 Jam" : "Disewa")} (Tidak Tersedia)
              </span>
            )}
          </>
        ) : (
          <span className="font-mono text-ink-muted">
            Pilih tanggal untuk melihat statusnya.
          </span>
        )}
      </div>

      {calendar?.source === "offline" && (
        <p className="mt-2 text-xs text-ink-subtle">
          Server tidak bisa dihubungi, jadwal yang tampil adalah data contoh.
        </p>
      )}
    </div>
  );
}

export function StickyEscrowCheckoutCard({ item }: { item: CatalogListItem }) {
  const [days, setDays] = useState<number>(2);
  const serviceFee = 2500;
  const rentalSubtotal = item.pricePerDay * days;
  const grandTotal = rentalSubtotal + item.deposit + serviceFee;

  return (
    <div className="rounded-2xl border border-hairline bg-surface p-5">
      <div className="flex items-baseline justify-between border-b border-surface-muted pb-4">
        <div>
          <span className="block text-xs font-semibold text-ink-subtle">
            Tarif Sewa Harian
          </span>
          <p className="mt-0.5 font-mono text-2xl font-bold text-ink">
            {formatRupiah(item.pricePerDay)}
            <span className="font-sans text-xs font-normal text-ink-subtle">
              {" "}
              / hari
            </span>
          </p>
        </div>
        <span className="rounded-md border border-hairline bg-canvas px-2 py-1 font-mono text-xs font-semibold text-ink-muted">
          {item.sku}
        </span>
      </div>

      {/* Duration Estimator */}
      <div className="mt-4 rounded-xl border border-hairline bg-surface-subtle p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-ink">
            Simulasi Durasi Sewa
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDays((d) => Math.max(1, d - 1))}
              aria-label="Kurangi hari"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-hairline bg-surface text-ink hover:border-ink"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-14 text-center font-mono text-xs font-bold text-ink">
              {days} Hari
            </span>
            <button
              type="button"
              onClick={() => setDays((d) => Math.min(14, d + 1))}
              aria-label="Tambah hari"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-hairline bg-surface text-ink hover:border-ink"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Fee Breakdown */}
      <dl className="mt-4 space-y-2.5 border-b border-surface-muted pb-4 text-xs">
        <div className="flex justify-between">
          <dt className="text-ink-muted">
            Sewa ({days} hari × {formatRupiah(item.pricePerDay)})
          </dt>
          <dd className="font-mono font-semibold text-ink">
            {formatRupiah(rentalSubtotal)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Deposit Escrow (Refund 100%)</dt>
          <dd className="font-mono font-semibold text-ink">
            {formatRupiah(item.deposit)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Biaya Gateway Xendit</dt>
          <dd className="font-mono font-semibold text-ink">
            {formatRupiah(serviceFee)}
          </dd>
        </div>
      </dl>

      <div className="mt-3.5 flex items-center justify-between">
        <span className="text-xs font-bold text-ink">
          Estimasi Total Escrow
        </span>
        <span className="font-mono text-lg font-bold text-accent">
          {formatRupiah(grandTotal)}
        </span>
      </div>

      <div className="mt-5 space-y-2">
        <Link
          href={`/rentals/request?item=${item.id}`}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-xs font-semibold text-canvas transition hover:bg-accent"
        >
          <Clock className="size-4" />
          <span>Ajukan Sewa &amp; Hold 24 Jam</span>
          <ArrowUpRight className="size-3.5" />
        </Link>

        <Link
          href="/payments"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-surface px-4 text-xs font-medium text-ink transition hover:border-ink hover:bg-surface-subtle"
        >
          <CreditCard className="size-3.5 text-ink-muted" />
          <span>Simulasi Checkout Xendit</span>
        </Link>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-forest/20 bg-forest-subtle/60 p-3 text-xs leading-relaxed text-forest">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <p>
          Deposit <strong>{formatRupiah(item.deposit)}</strong> ditahan di rekber dan kembali 100% saat alat dikembalikan.
        </p>
      </div>
    </div>
  );
}
