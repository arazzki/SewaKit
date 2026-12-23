import Link from "next/link";
import { Star, ShieldCheck, ArrowUpRight } from "lucide-react";
import { getCategoryName } from "@/data/dummyItems";
import type { CatalogListItem } from "@/lib/catalog";
import { formatRupiah } from "@/lib/format";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ExpandDetails from "@/components/ui/expand-details";
import InfoHoverCard from "@/components/ui/info-hover-card";
import ItemThumbnail from "./ItemThumbnail";

export default function ItemCard({ item }: { item: CatalogListItem }) {
  const isAvailable = item.unitsAvailable > 0;

  return (
    <Card
      as="article"
      variant="interactive"
      className="group flex flex-col"
    >
      <Link
        href={`/catalog/${item.id}`}
        className="relative block p-2.5 pb-0"
      >
        <div className="relative overflow-hidden rounded-xl border border-white/70 bg-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <ItemThumbnail
            id={item.id}
            name={item.name}
            category={item.category}
            imageUrl={item.imageUrl}
            sku={item.sku}
          />

          <div className="absolute left-2.5 top-2.5 z-10">
            <Badge variant={isAvailable ? "available" : "rented"} dot>
              {isAvailable ? `Tersedia (${item.unitsAvailable})` : "Disewa"}
            </Badge>
          </div>

          {item.rating !== null && (
            <div className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/75 px-2.5 py-0.5 font-mono text-xs font-semibold text-ink backdrop-blur-md shadow-xs">
              <Star className="size-3 fill-accent text-accent" />
              <span>{item.rating.toFixed(1)}</span>
            </div>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="mb-1 truncate text-xs font-medium text-accent">
          {item.categoryName ?? getCategoryName(item.category)}
        </span>

        <Link
          href={`/catalog/${item.id}`}
          className="line-clamp-1 text-base font-bold tracking-tight text-ink transition group-hover:text-accent"
        >
          {item.name}
        </Link>

        <ExpandDetails
          className="mt-3.5 mb-4"
          label="Detail & COD"
          summary={item.codLocation}
          items={[
            {
              label: "Pemilik",
              value: (
                <span className="inline-flex items-center gap-1">
                  <span className="truncate">{item.ownerName}</span>
                  <ShieldCheck
                    className="size-3.5 shrink-0 text-forest"
                    aria-label="Terverifikasi Tel-U"
                  />
                </span>
              ),
            },
            {
              label: "Kondisi",
              value: item.condition,
            },
            {
              label: "Titik COD",
              value: item.codLocation,
            },
            {
              label: "Deposit",
              value: (
                <span className="font-mono">{formatRupiah(item.deposit)}</span>
              ),
            },
          ]}
        />

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-surface-muted pt-3.5">
          <div>
            <div className="flex items-center gap-1 text-xs text-ink-subtle">
              <span>Sewa / hari</span>
              <InfoHoverCard
                label={`deposit ${item.name}`}
                title="Deposit Aman via Rekber"
                description={`Deposit ${formatRupiah(item.deposit)} ditahan sementara oleh rekber kampus dan cair 100% setelah alat kembali dalam kondisi baik.`}
                footer={`COD: ${item.codLocation}`}
                href="/disputes"
                hrefLabel="Aturan →"
              />
            </div>
            <span className="font-mono text-lg font-bold text-ink">
              {formatRupiah(item.pricePerDay)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              href={`/catalog/${item.id}`}
              variant="outline"
              size="sm"
              className="rounded-full px-3"
            >
              Detail
            </Button>
            <Button
              href={`/rentals/request?item=${item.id}`}
              size="sm"
              className="rounded-full px-3.5"
            >
              <span>Sewa</span>
              <ArrowUpRight className="size-3" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
