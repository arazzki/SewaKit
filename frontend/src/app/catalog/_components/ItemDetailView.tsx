"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Star,
  MapPin,
  ShieldCheck,
  Cpu,
  CheckCircle2,
  Package,
  PackageX,
  WifiOff,
} from "lucide-react";
import UserRating from "@/components/UserRating";
import { getCategoryName } from "@/data/dummyItems";
import { toApiError } from "@/lib/api";
import { getCatalogItem, type CatalogListItem } from "@/lib/catalog";
import Badge from "@/components/ui/badge";
import ItemThumbnail from "./ItemThumbnail";
import {
  AvailabilityCalendar,
  StickyEscrowCheckoutCard,
} from "./ItemBookingInteractive";

type DetailState =
  | { status: "ready"; item: CatalogListItem; source: "api" | "offline" }
  | { status: "not-found" }
  | { status: "error"; message: string };

/**
 * Detail barang dari GET /api/catalog/items/{id}.
 * fallbackItem (data contoh) ditampilkan dulu dan dipakai kalau backend mati.
 */
export default function ItemDetailView({
  id,
  fallbackItem,
}: {
  id: string;
  fallbackItem: CatalogListItem | null;
}) {
  const [state, setState] = useState<DetailState | null>(
    fallbackItem ? { status: "ready", item: fallbackItem, source: "offline" } : null,
  );
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCatalogItem(id)
      .then((item) => {
        if (!cancelled) setState({ status: "ready", item, source: "api" });
      })
      .catch((error) => {
        if (cancelled) return;
        const apiError = toApiError(error);
        if (apiError.status === 404) {
          setState({ status: "not-found" });
        } else if (!fallbackItem) {
          setState({ status: "error", message: apiError.message });
        }
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id, fallbackItem]);

  if (state === null) {
    return <div className="mt-6 h-96 animate-pulse rounded-2xl border border-hairline bg-surface" />;
  }

  if (state.status === "not-found") {
    return (
      <EmptyState
        icon={<PackageX className="size-5" />}
        title="Barang tidak ditemukan"
        message="Barang ini mungkin sudah dihapus atau tidak lagi disewakan pemiliknya."
      />
    );
  }

  if (state.status === "error") {
    return (
      <EmptyState
        icon={<WifiOff className="size-5" />}
        title="Detail barang belum bisa dimuat"
        message={state.message}
      />
    );
  }

  const { item } = state;

  return (
    <>
      {checked && state.source === "offline" && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-warning-border bg-warning-subtle px-4 py-3 text-xs text-warning-ink"
        >
          <WifiOff className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Server katalog tidak bisa dihubungi.</strong> Yang tampil
            adalah data contoh.
          </p>
        </div>
      )}
      <ItemDetailContent item={item} />
    </>
  );
}

function EmptyState({
  icon,
  title,
  message,
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
}) {
  return (
    <div className="glass-panel mt-6 rounded-2xl border border-dashed p-12 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-muted">
        {icon}
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      <p className="mt-1 text-xs text-ink-muted">{message}</p>
      <Link
        href="/catalog"
        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-medium text-canvas transition hover:bg-ink-muted"
      >
        Kembali ke katalog
      </Link>
    </div>
  );
}

function ItemDetailContent({ item }: { item: CatalogListItem }) {
  const isAvailable = item.unitsAvailable > 0;

  return (
    <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column: Hardware Datasheet & Calendar (8 Columns) */}
      <div className="space-y-6 lg:col-span-8">
        {/* Main Hardware Showcase Card */}
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          <div className="relative border-b border-surface-muted">
            <ItemThumbnail
              id={item.id}
              name={item.name}
              category={item.category}
              imageUrl={item.imageUrl}
              sku={item.sku}
              size="lg"
            />
            <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
              <Badge variant={isAvailable ? "available" : "rented"} dot>
                {isAvailable
                  ? `Tersedia (${item.unitsAvailable} Unit)`
                  : "Sedang Disewa"}
              </Badge>
              <Badge variant="outline">{item.categoryName ?? getCategoryName(item.category)}</Badge>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-ink-subtle">
              <span>KODE SKU: {item.sku}</span>
              <div className="flex items-center gap-3">
                {item.rating !== null ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <Star className="size-3.5 fill-accent text-accent" />
                    {item.rating.toFixed(1)} ({item.completedRentals} sewa sukses)
                  </span>
                ) : (
                  <span>Unit baru terdaftar</span>
                )}
                {item.itemId && (
                  <Link href={`/reviews?item=${item.itemId}`} className="font-semibold text-accent-ink hover:underline">
                    Lihat ulasan
                  </Link>
                )}
              </div>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {item.name}
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {item.description}
            </p>

            {/* Quick Metadata Strip */}
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-surface-muted pt-4 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-surface-muted bg-surface-subtle p-3">
                <Package className="size-4 text-ink" />
                <div>
                  <span className="block font-mono text-xs uppercase text-ink-subtle">
                    Kondisi Fisik
                  </span>
                  <span className="text-xs font-bold text-ink">
                    {item.condition}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-surface-muted bg-surface-subtle p-3">
                <MapPin className="size-4 text-accent" />
                <div>
                  <span className="block font-mono text-xs uppercase text-ink-subtle">
                    Titik COD Utama
                  </span>
                  <span className="text-xs font-bold text-ink">
                    {item.codLocation}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-surface-muted bg-surface-subtle p-3">
                <CheckCircle2 className="size-4 text-forest" />
                <div>
                  <span className="block font-mono text-xs uppercase text-ink-subtle">
                    Inspeksi COD
                  </span>
                  <span className="text-xs font-bold text-ink">
                    Wajib Checklist 2 Arah
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specification Datasheet */}
        <section className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          <div className="flex items-center justify-between border-b border-surface-muted bg-surface-subtle px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Cpu className="size-4 text-ink" />
              <h2 className="text-sm font-bold text-ink">
                Spesifikasi &amp; Kelengkapan
              </h2>
            </div>
          </div>

          <dl className="divide-y divide-surface-muted">
            {item.specs.map((spec) => (
              <div
                key={spec.label}
                className="grid grid-cols-1 gap-1 px-5 py-3.5 text-xs sm:grid-cols-3 sm:gap-4"
              >
                <dt className="font-mono uppercase tracking-wider text-ink-subtle">
                  {spec.label}
                </dt>
                <dd className="font-medium text-ink sm:col-span-2">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Interactive Anti-Collision Availability Calendar */}
        <AvailabilityCalendar itemId={item.id} />
      </div>

      {/* Right Column: Sticky Checkout & Verified Owner Card (4 Columns) */}
      <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
        <StickyEscrowCheckoutCard item={item} />

        {/* Verified Student Owner Card */}
        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <span className="block text-xs font-semibold text-ink-subtle">
            PEMILIK ALAT
          </span>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink font-mono text-sm font-bold text-canvas">
              {item.ownerName
                .split(" ")
                .slice(0, 2)
                .map((w) => w[0])
                .join("")}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-ink">
                  {item.ownerName}
                </p>
                <ShieldCheck className="size-4 shrink-0 text-forest" />
              </div>
              <p className="truncate font-mono text-xs text-ink-muted">
                NIM {(item.ownerNim ?? "").slice(0, 8)}•••• • {item.ownerProdi}
              </p>
              {item.ownerId && item.ownerRating && (
                <UserRating userId={item.ownerId} rating={item.ownerRating} className="mt-1" />
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-surface-muted pt-3.5 font-mono text-xs">
            <div className="rounded-xl bg-canvas p-2.5">
              <span className="block text-xs text-ink-subtle">
                TRANSAKSI SUKSES
              </span>
              <span className="font-bold text-ink">
                {item.completedRentals}× Sewa
              </span>
            </div>
          </div>

          <Link
            href={item.ownerId ? `/reviews?user=${item.ownerId}` : "/reviews"}
            className="mt-3 flex w-full items-center justify-between rounded-xl border border-hairline bg-surface-subtle px-3.5 py-2.5 text-xs font-semibold text-ink transition hover:border-ink hover:bg-surface"
          >
            <span className="inline-flex items-center gap-1.5">
              <Star className="size-3.5 fill-accent text-accent" />
              <span>Lihat Ulasan Pemilik</span>
            </span>
            <span className="font-mono text-accent-ink">→</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
