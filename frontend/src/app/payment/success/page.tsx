"use client";

import Link from "next/link";
import { CheckCircle2, ArrowUpRight, Home } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Badge from "@/components/ui/badge";

export default function PaymentSuccessPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <PageHeader
        eyebrow="Pembayaran Rekber"
        title="Pembayaran Berhasil"
        description="Simulasi pembayaran Xendit telah selesai diproses."
        actions={
          <Badge variant="available" dot className="px-3 py-1.5 text-xs">
            TRANSAKSI SELESAI
          </Badge>
        }
      />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-forest/25 bg-surface p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest text-white">
            <CheckCircle2 className="size-7" />
          </div>

          <h2 className="mt-5 text-xl font-bold text-ink">
            Terima Kasih! Pembayaran Kamu Sudah Diterima
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Dana sewa dan deposit jaminan sudah tercatat. Kamu bisa melanjutkan
            ke tahap serah terima barang atau kembali ke beranda.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/handover"
              className="inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-hover"
            >
              <span>Lanjut ke Protokol COD</span>
              <ArrowUpRight className="size-4" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted"
            >
              <Home className="size-4" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}