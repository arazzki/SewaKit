"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { useRentals } from "@/components/rentals/useRentals";
import { formatRupiah } from "@/lib/format";
import type { RentalStatus } from "@/lib/rentals";
import PaymentDetail from "./_components/PaymentDetail";

const UNPAID: readonly RentalStatus[] = ["DISETUJUI_MENUNGGU_BAYAR"];

function UnpaidRentals() {
  const { rentals, isLoading, error, hasMore, isLoadingMore, loadMore, refresh } = useRentals(
    "RENTER",
    UNPAID,
  );

  if (isLoading) return <RentalLoading />;
  if (error) return <RentalError error={error} redirect="/payments" onRetry={refresh} />;
  if (rentals.length === 0) {
    return (
      <RentalEmpty title="Tidak ada sewa yang perlu dibayar">
        Tagihan muncul di sini setelah pemilik menyetujui pengajuan Anda.
      </RentalEmpty>
    );
  }

  return (
    <div className="space-y-4">
      {rentals.map((rental) => (
        <Card key={rental.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="space-y-1.5">
            <RentalStatusBadge rental={rental} />
            <h2 className="text-sm font-bold text-ink">{rental.itemName}</h2>
            <p className="font-mono text-xs text-ink-muted">
              {rental.startDate} s/d {rental.endDate} •{" "}
              {formatRupiah(rental.rentalCost + rental.depositAmount)}
            </p>
          </div>
          <Button href={`/payments?rental=${rental.id}`} variant="accent" size="sm">
            <span>Bayar</span>
            <ArrowRight className="size-3.5" />
          </Button>
        </Card>
      ))}
      {hasMore && (
        <Button variant="outline" size="sm" disabled={isLoadingMore} onClick={loadMore}>
          {isLoadingMore ? "Memuat..." : "Muat Lagi"}
        </Button>
      )}
    </div>
  );
}

function PaymentContent() {
  const rentalId = useSearchParams().get("rental");

  return rentalId ? <PaymentDetail key={rentalId} rentalId={rentalId} /> : <UnpaidRentals />;
}

export default function PaymentPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        eyebrow="Pembayaran Rekber"
        title="Pembayaran Sewa & Deposit"
        actions={
          <Button href="/rentals/request" variant="outline">
            ← Pengajuan Sewa
          </Button>
        }
      />
      <main className="page-container flex-1 py-8 sm:py-10">
        <Suspense fallback={<RentalLoading />}>
          <PaymentContent />
        </Suspense>
      </main>
    </div>
  );
}
