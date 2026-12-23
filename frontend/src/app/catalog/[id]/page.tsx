import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { DUMMY_ITEMS, getItemById } from "@/data/dummyItems";
import ItemDetailView from "../_components/ItemDetailView";

export async function generateStaticParams() {
  return DUMMY_ITEMS.map((item) => ({ id: item.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/catalog/[id]">): Promise<Metadata> {
  const { id } = await params;
  const item = getItemById(id);
  return {
    title: item
      ? `${item.name} - SewaKit`
      : "Detail Alat - SewaKit",
  };
}

export default function ItemDetailPage({ params }: PageProps<"/catalog/[id]">) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="page-container flex-1 py-8">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink"
        >
          <ArrowLeft className="size-3.5" />
          <span>Kembali ke Katalog Alat</span>
        </Link>

        <Suspense fallback={<ItemDetailSkeleton />}>
          <ItemDetail params={params} />
        </Suspense>
      </main>
    </div>
  );
}

function ItemDetailSkeleton() {
  return (
    <div className="mt-6 grid animate-pulse grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <div className="h-80 rounded-2xl border border-hairline bg-surface" />
        <div className="h-44 rounded-2xl border border-hairline bg-surface" />
      </div>
      <div className="h-96 rounded-2xl border border-hairline bg-surface lg:col-span-4" />
    </div>
  );
}

async function ItemDetail({
  params,
}: {
  params: PageProps<"/catalog/[id]">["params"];
}) {
  const { id } = await params;
  // Data contoh dipakai sebagai tampilan awal dan cadangan saat backend mati.
  // Barang baru (hanya ada di database) tetap bisa dibuka: datanya diambil dari API.
  const fallbackItem = getItemById(id) ?? null;

  return <ItemDetailView id={id} fallbackItem={fallbackItem} />;
}
