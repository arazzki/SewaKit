"use client";

import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import ItemCard from "@/app/catalog/_components/ItemCard";
import ItemThumbnail from "@/app/catalog/_components/ItemThumbnail";
import { categoryIcon } from "@/components/catalog/categoryIcon";
import { useCatalogOverview } from "@/components/catalog/useCatalogOverview";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import NumberTicker from "@/components/ui/number-ticker";
import SectionHeading from "@/components/ui/section-heading";
import { formatRupiah } from "@/lib/format";

const SKELETON = "animate-pulse border border-hairline bg-surface";

export function HomeOfflineNotice() {
  const { isOffline } = useCatalogOverview();
  if (!isOffline) return null;

  return (
    <p
      role="status"
      className="mb-5 rounded-xl border border-warning-border bg-warning-subtle px-4 py-3 text-xs text-warning-ink"
    >
      <strong>Server katalog tidak bisa dihubungi.</strong> Alat yang tampil adalah data contoh.
    </p>
  );
}

export function HomeItemTotal() {
  const { total, isLoading } = useCatalogOverview();
  return isLoading ? <span aria-label="Memuat">–</span> : <NumberTicker value={total} delay={0.2} />;
}

export function HomeSpotlight() {
  const { popular, isLoading } = useCatalogOverview();
  const item = popular[0];

  if (isLoading) return <div className={`h-72 rounded-3xl ${SKELETON}`} />;
  if (!item) return null;

  const isAvailable = item.unitsAvailable > 0;
  return (
    <Card className="group relative rounded-3xl">
      <div className="p-2.5 pb-0">
        <div className="relative overflow-hidden rounded-2xl border border-white/75 bg-white/40">
          <ItemThumbnail
            id={item.id}
            name={item.name}
            category={item.category}
            imageUrl={item.imageUrl}
            size="sm"
            className="h-48 w-full rounded-2xl"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/15 to-transparent" />
          <div className="absolute left-3 top-3 flex items-center gap-2">
            <Badge variant="dark">Rekomendasi</Badge>
            <Badge variant={isAvailable ? "available" : "rented"} dot>
              {isAvailable ? "Tersedia" : "Disewa"}
            </Badge>
          </div>
          <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-3 text-white">
            <div className="min-w-0">
              <span className="text-xs text-ink-inverse-muted">{item.categoryName}</span>
              <h2 className="line-clamp-2 text-sm font-bold leading-snug sm:text-base">{item.name}</h2>
            </div>
            {item.rating !== null && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/80 bg-white/80 px-2.5 py-0.5 font-mono text-xs font-bold text-ink shadow-xs backdrop-blur-md">
                <Star className="size-3 fill-accent text-accent" />
                {item.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-4">
        <div>
          <span className="block text-xs text-ink-subtle">Harga sewa / hari</span>
          <span className="font-mono text-base font-bold text-ink">{formatRupiah(item.pricePerDay)}</span>
        </div>
        <Button href={`/catalog/${item.id}`} size="sm" className="rounded-full px-4">
          <span>Lihat Detail</span>
          <ArrowUpRight className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}

export function HomeCategories() {
  const { categories, isLoading } = useCatalogOverview();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {isLoading &&
        [1, 2, 3, 4].map((n) => <div key={n} className={`h-40 rounded-2xl ${SKELETON}`} />)}
      {categories.map((category) => {
        const Icon = categoryIcon(category.slug);
        return (
          <Link
            key={category.slug}
            href={`/catalog?category=${category.slug}`}
            className="glass-panel-interactive group flex flex-col justify-between rounded-2xl border p-5"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink/10 bg-white/75 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md transition group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
                  <Icon className="size-4.5" strokeWidth={1.6} />
                </div>
                <span className="glass-pill rounded-full px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                  <span className="font-mono font-semibold text-ink">{category.itemCount}</span> alat
                </span>
              </div>
              <h3 className="text-base font-bold text-ink transition group-hover:text-accent">
                {category.name}
              </h3>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-ink/8 pt-3 text-xs font-medium text-ink">
              <span>Lihat alat</span>
              <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function HomePopular() {
  const { popular, total, isLoading } = useCatalogOverview();
  if (!isLoading && popular.length === 0) return null;

  return (
    <section>
      <div className="page-container py-14">
        <SectionHeading
          eyebrow="Siap Disewa"
          title="Alat yang Sering Dipinjam Mahasiswa"
          action={
            <Button
              href="/catalog"
              variant="outline"
              className="border-ink hover:bg-ink hover:text-canvas"
            >
              <span>{isLoading ? "Lihat Semua" : `Lihat Semua (${total} Alat)`}</span>
              <ArrowUpRight className="size-3.5" />
            </Button>
          }
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {isLoading &&
            [1, 2, 3, 4].map((n) => <div key={n} className={`h-96 rounded-2xl ${SKELETON}`} />)}
          {popular.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
