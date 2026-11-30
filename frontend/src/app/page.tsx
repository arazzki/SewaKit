import Link from "next/link";
import { DUMMY_ITEMS, getCategoryName, type CategorySlug } from "@/data/dummyItems";
import { formatRupiah } from "@/lib/format";
import ItemCard from "@/app/catalog/_components/ItemCard";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import ExpandableCard from "@/components/ui/expandable-card";
import InfoHoverCard from "@/components/ui/info-hover-card";
import NumberTicker from "@/components/ui/number-ticker";
import SectionHeading from "@/components/ui/section-heading";
import {
  ArrowUpRight,
  Cpu,
  Camera,
  FlaskConical,
  Radio,
  Wallet,
  SlidersHorizontal,
  UserCheck,
  MapPin,
  ShieldCheck,
  Clock,
  CreditCard,
  ScanLine,
  Star,
} from "lucide-react";

const CATEGORIES: {
  name: string;
  slug: CategorySlug;
  icon: typeof Cpu;
}[] = [
  {
    name: "IoT & Elektronika",
    slug: "iot-elektronika",
    icon: Cpu,
  },
  {
    name: "Kamera & Multimedia",
    slug: "komputer-multimedia",
    icon: Camera,
  },
  {
    name: "Praktikum & Akademik",
    slug: "akademik",
    icon: FlaskConical,
  },
  {
    name: "Acara & Kepanitiaan",
    slug: "acara-kegiatan",
    icon: Radio,
  },
];

const CAMPUS_COD_ZONES = [
  { name: "Lobi Gedung TULT" },
  { name: "Selasar GKU" },
  { name: "Open Library Lt. 5" },
  { name: "Student Center" },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "1",
    title: "Pilih Alat & Tanggal",
    desc: "Ajukan tanggal sewa, jadwal otomatis ditahan 24 jam.",
    footnote: "Tahan jadwal 24 jam",
    points: [
      "Pilih unit yang tersedia dan tentukan durasi peminjaman.",
      "Pemilik menerima notifikasi dan memiliki waktu 24 jam untuk menyetujui.",
    ],
    href: "/catalog",
    cta: "Cari di Katalog",
    icon: Clock,
  },
  {
    step: "2",
    title: "Bayar Lewat Rekber",
    desc: "Bayar sewa & deposit dalam 2 jam via QRIS/VA.",
    footnote: "Batas bayar 2 jam",
    points: [
      "Biaya sewa dan deposit ditahan sementara oleh sistem rekber kampus.",
      "Mendukung pembayaran instan lewat QRIS dan Virtual Account.",
    ],
    href: "/payments",
    cta: "Lihat Pembayaran",
    icon: CreditCard,
  },
  {
    step: "3",
    title: "Cek Fisik & COD Kampus",
    desc: "Ambil alat di titik COD kampus & cek kondisi fisik.",
    footnote: "4 titik COD resmi Tel-U",
    points: [
      "Ketemuan langsung di Lobi TULT, Selasar GKU, Open Library, atau Student Center.",
      "Lengkapi checklist kondisi fisik & foto serah terima sebelum alat digunakan.",
    ],
    href: "/handover",
    cta: "Alur Serah Terima",
    icon: ScanLine,
  },
  {
    step: "4",
    title: "Kembalikan & Deposit Cair",
    desc: "Barang kembali aman, deposit cair 100%.",
    footnote: "Deposit cair 100%",
    points: [
      "Verifikasi kelengkapan dan fungsi alat saat pengembalian bersama pemilik.",
      "Setelah terkonfirmasi aman, deposit langsung dicairkan kembali ke penyewa.",
    ],
    href: "/disputes",
    cta: "Aturan Deposit",
    icon: ShieldCheck,
  },
];

const WORKSPACE_SHORTCUTS = [
  {
    title: "Mahasiswa Penyewa",
    icon: UserCheck,
    links: [
      { label: "Katalog Alat", href: "/catalog" },
      { label: "Ajukan Sewa", href: "/rentals/request" },
      { label: "Pembatalan", href: "/rentals/cancellation" },
    ],
  },
  {
    title: "Pemilik Alat",
    icon: Wallet,
    links: [
      { label: "Barang Saya", href: "/owner/items" },
      { label: "Dompet & Penarikan", href: "/owner/wallet" },
      { label: "Ulasan", href: "/reviews" },
    ],
  },
  {
    title: "Moderator Kampus",
    icon: SlidersHorizontal,
    links: [
      { label: "Dashboard Admin", href: "/admin/dashboard" },
      { label: "Kategori Alat", href: "/admin/categories" },
    ],
  },
];

export default function HomePage() {
  const spotlightItem = DUMMY_ITEMS[0];
  const featuredItems = DUMMY_ITEMS.slice(0, 8);

  return (
    <div className="min-h-screen text-ink">
      {/* Hero */}
      <section className="border-b border-ink/8">
        <div className="page-container py-8 lg:py-12">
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
                      description="Setelah disetujui pemilik, selesaikan pembayaran sewa dan deposit dalam 2 jam via QRIS/VA."
                      footer="Dana aman di rekber"
                      href="/payments"
                      hrefLabel="Detail →"
                    />
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-accent">
                    <NumberTicker value={2} delay={0.1} /> Jam
                  </span>
                </div>
                <div className="glass-panel-subtle rounded-2xl p-3.5">
                  <span className="block text-xs text-ink-subtle">
                    Lokasi COD
                  </span>
                  <span className="mt-1 block font-mono text-xl font-bold text-forest">
                    <NumberTicker
                      value={CAMPUS_COD_ZONES.length}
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
                    <NumberTicker value={DUMMY_ITEMS.length} delay={0.2} /> Alat
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-5">
              {/* Spotlight Item */}
              <Card className="group relative rounded-3xl">
                <div className="p-2.5 pb-0">
                  <div className="relative h-48 w-full overflow-hidden rounded-2xl border border-white/75 bg-white/40">
                    <img
                      src={spotlightItem.imageUrl}
                      alt={spotlightItem.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/15 to-transparent" />
                    <div className="absolute left-3 top-3 flex items-center gap-2">
                      <Badge variant="dark">Pilihan Minggu Ini</Badge>
                      <Badge variant="available" dot>
                        Tersedia
                      </Badge>
                    </div>
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-white">
                      <div>
                        <span className="text-xs text-ink-inverse-muted">
                          <span className="font-mono">{spotlightItem.sku}</span> •{" "}
                          {getCategoryName(spotlightItem.category)}
                        </span>
                        <h2 className="text-sm font-bold leading-snug sm:text-base">
                          {spotlightItem.name}
                        </h2>
                      </div>
                      {spotlightItem.rating && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/80 bg-white/80 px-2.5 py-0.5 font-mono text-xs font-bold text-ink backdrop-blur-md shadow-xs">
                          <Star className="size-3 fill-accent text-accent" />
                          {spotlightItem.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="block text-xs text-ink-subtle">
                        Harga sewa / hari
                      </span>
                      <span className="font-mono text-base font-bold text-ink">
                        {formatRupiah(spotlightItem.pricePerDay)}
                      </span>
                    </div>
                    <div className="h-7 w-px bg-ink/10" />
                    <div>
                      <span className="block text-xs text-ink-subtle">
                        Lokasi COD
                      </span>
                      <span className="text-xs font-semibold text-ink">
                        {spotlightItem.codLocation}
                      </span>
                    </div>
                  </div>

                  <Button
                    href={`/catalog/${spotlightItem.id}`}
                    size="sm"
                    className="rounded-full px-4"
                  >
                    <span>Lihat Detail</span>
                    <ArrowUpRight className="size-3.5" />
                  </Button>
                </div>
              </Card>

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
                    href="/handover"
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Panduan COD →
                  </Link>
                </div>

                <div className="flex flex-wrap gap-2">
                  {CAMPUS_COD_ZONES.map((zone) => (
                    <div
                      key={zone.name}
                      className="glass-pill rounded-full px-3.5 py-1.5"
                    >
                      <span className="block truncate text-xs font-semibold text-ink">
                        {zone.name}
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink transition hover:text-accent"
              >
                <span>Semua Kategori</span>
                <ArrowUpRight className="size-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((cat) => {
              const IconComponent = cat.icon;
              const itemCount = DUMMY_ITEMS.filter(
                (item) => item.category === cat.slug,
              ).length;
              return (
                <Link
                  key={cat.slug}
                  href={`/catalog?category=${cat.slug}`}
                  className="glass-panel-interactive group flex flex-col justify-between rounded-2xl border p-5"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink/10 bg-white/75 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md transition group-hover:border-ink group-hover:bg-ink group-hover:text-canvas">
                        <IconComponent className="size-4.5" strokeWidth={1.6} />
                      </div>
                      <span className="glass-pill rounded-full px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                        <span className="font-mono font-semibold text-ink">{itemCount}</span> alat
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-ink transition group-hover:text-accent">
                      {cat.name}
                    </h3>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-ink/8 pt-3 text-xs font-medium text-ink">
                    <span>Lihat alat</span>
                    <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Katalog Populer */}
      <section className="border-b border-ink/8">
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
                <span>Lihat Semua ({DUMMY_ITEMS.length} Alat)</span>
                <ArrowUpRight className="size-3.5" />
              </Button>
            }
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {featuredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Cara Kerja & Akses Cepat */}
      <section id="cara-kerja" className="scroll-mt-24">
        <div className="page-container space-y-10 py-14">
          <div>
            <SectionHeading
              eyebrow="Cara Kerja"
              title="Alur Sewa yang Jelas dari Awal Sampai Kembali"
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <ExpandableCard
                    key={item.step}
                    icon={<Icon className="size-4" />}
                    eyebrow={`Langkah ${item.step}`}
                    title={item.title}
                    cue="Lihat alur"
                    footnote={item.footnote}
                    sections={[
                      {
                        title: "Ringkasan",
                        body: item.desc,
                      },
                      {
                        title: "Yang perlu diperhatikan",
                        items: item.points,
                      },
                    ]}
                    action={{
                      label: item.cta,
                      href: item.href,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {WORKSPACE_SHORTCUTS.map((role) => {
              const Icon = role.icon;
              return (
                <Card key={role.title} variant="subtle" className="p-5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-ink">
                      <Icon className="size-4" />
                    </div>
                    <h3 className="text-sm font-bold text-ink">{role.title}</h3>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {role.links.map((link) => (
                      <Button
                        key={link.href}
                        href={link.href}
                        variant="outline"
                        size="xs"
                        className="text-xs"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="size-3" />
                      </Button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
