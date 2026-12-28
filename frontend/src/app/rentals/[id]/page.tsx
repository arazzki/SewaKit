import type { Metadata } from "next";
import { Suspense } from "react";
import RentalDetailClient from "./RentalDetailClient";

export const metadata: Metadata = { title: "Detail Pesanan - SewaKit" };

async function RentalDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RentalDetailClient id={id} />;
}

export default function RentalDetailPage({
  params,
}: PageProps<"/rentals/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="page-container flex-1 py-12 text-xs text-ink-subtle">
          Memuat detail pesanan...
        </div>
      }
    >
      <RentalDetailLoader params={params} />
    </Suspense>
  );
}
