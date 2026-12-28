import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import {
  HomeCategories,
  HomeItemTotal,
  HomeOfflineNotice,
  HomePopular,
  HomeSpotlight,
} from "@/app/_components/HomeCatalog";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import InfoHoverCard from "@/components/ui/info-hover-card";
import NumberTicker from "@/components/ui/number-ticker";
import SectionHeading from "@/components/ui/section-heading";
import { COD_POINTS } from "@/lib/cod";

export default function HomePage() {
  return (
    <div className="min-h-screen text-ink">
      {/* Hero */}
      <section className="border-b border-ink/8">
        <div className="page-container py-8 lg:py-12">
          <HomeOfflineNotice />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="glass-panel-hero flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-7">
              <div className="relative z-10 space-y-5">
                <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                  Sewa alat praktikum &amp; kegiatan kampus,{" "}
                  <span className="underline decoration-accent decoration-2 underline-offset-6">
                    tanpa harus beli baru.
                  </span>
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
                  Pinjam alat praktikum, kit IoT, kamera, hingga HT kepanitiaan dari sesama mahasiswa Tel-U dengan jaminan rekber dan COD di kampus.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button href="/catalog" size="lg" className="rounded-full px-6">
                    <span>Lihat Katalog Alat</span>
                    <ArrowUpRight className="size-4" />
                  </Button>
                  <Button
                    href="/rentals/request"
                    variant="outline"
                    size="lg"
                    className="rounded-full px-5"
                  >
                    <Clock className="size-4 text-accent" />
                    <span>Ajukan Sewa</span>
                  </Button>
                  <Link
                    href="/owner/items"
                    className="inline-flex h-11 items-center px-2 text-xs font-semibold text-ink-muted underline underline-offset-4 transition hover:text-ink"
                  >
                    Punya alat nganggur? Sewakan →
                  </Link>
                </div>
              </div>

              <div className="relative z-10 mt-8 grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
                <div className="glass-panel-subtle rounded-2xl p-3.5">
                  <span className="flex items-center gap-1.5 text-xs text-ink-subtle">
                    <span>Tahan Jadwal</span>
                    <InfoHoverCard
                      label="Tahan Jadwal"
                      title="Otomatis Tahan 24 Jam"
                      description="Saat pengajuan dikirim, slot tanggal alat dikunci otomatis 24 jam sambil menunggu konfirmasi pemilik."
                      footer="Tanpa biaya tambahan"
                      href="/rentals/request"
                      hrefLabel="Ajukan →"
                    />
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-ink">
                    <NumberTicker value={24} /> Jam
                  </span>
                </div>
                <div className="glass-panel-subtle rounded-2xl p-3.5">
                  <span className="flex items-center gap-1.5 text-xs text-ink-subtle">
                    <span>Batas Bayar</span>
                    <InfoHoverCard
                      label="Batas Bayar"
                      title="Pembayaran via Rekber"
                      description="Setelah disetujui pemilik, selesaikan pembayaran sewa dan deposit dalam 2 jam via e-wallet atau kartu."
                      footer="Dana aman di rekber"
                      href="/payments"
                      hrefLabel="Detail →"
                    />
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-accent-ink">
                    <NumberTicker value={2} delay={0.1} /> Jam
                  </span>
                </div>
                <div className="glass-panel-subtle rounded-2xl p-3.5">
                  <span className="block text-xs text-ink-subtle">
                    Lokasi COD
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-forest">
                    <NumberTicker
                      value={COD_POINTS.length}
                      delay={0.15}
                    />{" "}
                    Titik
                  </span>
                </div>
                <div className="glass-panel-subtle rounded-2xl p-3.5">
                  <span className="block text-xs text-ink-subtle">
                    Total Koleksi
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-ink">
                    <HomeItemTotal /> Alat
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-5">
              <HomeSpotlight />

              {/* Campus COD Locations */}
              <Card className="flex-1 rounded-3xl p-5">
                <div className="mb-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="size-4 text-accent" />
                    <h3 className="text-xs font-bold text-ink">
                      Titik Ketemuan COD di Kampus
                    </h3>
                  </div>
                  <Link
                    href="/cara-kerja"
                    className="text-xs font-semibold text-accent-ink hover:underline"
                  >
                    Panduan COD →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {COD_POINTS.map((point) => (
                    <div
                      key={point.short}
                      className="glass-panel-subtle rounded-xl px-3.5 py-3"
                    >
                      <span className="block truncate text-xs font-semibold text-ink">
                        {point.short}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Kategori Alat */}
      <section className="border-b border-ink/8">
        <div className="page-container py-14">
          <SectionHeading
            eyebrow="Kategori Alat"
            title="Cari Sesuai Kebutuhan Kuliah & Kegiatan"
            action={
              <Link
                href="/catalog"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink transition hover:text-accent-ink"
              >
                <span>Semua Kategori</span>
                <ArrowUpRight className="size-4" />
              </Link>
            }
          />

          <HomeCategories />
        </div>
      </section>

      <HomePopular />
    </div>
  );
}
