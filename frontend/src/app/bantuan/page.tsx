import type { Metadata } from "next";
import {
  ArrowUpRight,
  Clock,
  CreditCard,
  ShieldCheck,
  MapPin,
  RotateCcw,
  Scale,
  Wallet,
  Package,
  UserX,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import Accordion, { type AccordionItemData } from "@/components/ui/accordion";

export const metadata: Metadata = {
  title: "Pusat Bantuan & Aturan Sewa - SewaKit",
  description:
    "Panduan lengkap cara sewa alat, pembayaran rekber, deposit jaminan, serah terima COD di kampus, hingga mediasi kendala di SewaKit.",
};

const RENTER_FAQ_ITEMS: AccordionItemData[] = [
  {
    id: 1,
    title: "Bagaimana sistem tahan jadwal 24 jam bekerja?",
    icon: <Clock className="size-4 text-accent" strokeWidth={1.75} />,
    content:
      "Tanggal dikunci 24 jam, lalu pengajuan batal otomatis tanpa biaya kalau pemilik tidak menjawab.",
    links: [
      { label: "Cari Alat di Katalog", href: "/catalog" },
      { label: "Ajukan Sewa", href: "/rentals/request" },
    ],
  },
  {
    id: 2,
    title: "Berapa lama batas waktu pembayaran setelah disetujui pemilik?",
    icon: <CreditCard className="size-4 text-forest" strokeWidth={1.75} />,
    content:
      "Paling lama 2 jam setelah disetujui dan sebelum jam COD, atau pesanan batal otomatis.",
    links: [{ label: "Halaman Pembayaran", href: "/payments" }],
  },
  {
    id: 3,
    title: "Di mana lokasi ketemuan COD dan kapan nomor WhatsApp terbuka?",
    icon: <MapPin className="size-4 text-accent" strokeWidth={1.75} />,
    content:
      "WhatsApp terbuka setelah lunas, dan COD di Lobi TULT, Selasar GKU, Open Library, atau Student Center.",
    links: [{ label: "Serah Terima", href: "/handover" }],
  },
  {
    id: 4,
    title: "Kapan uang deposit saya dikembalikan?",
    icon: <ShieldCheck className="size-4 text-forest" strokeWidth={1.75} />,
    content:
      "Setelah Anda menyetujui hasil cek pemilik, atau otomatis 48 jam kemudian, dikurangi denda kalau ada.",
    links: [{ label: "Deposit & Klaim", href: "/disputes" }],
  },
  {
    id: 5,
    title: "Berapa biaya kalau saya membatalkan sewa?",
    icon: <RotateCcw className="size-4 text-ink" strokeWidth={1.75} />,
    content:
      "Gratis sebelum bayar atau lebih dari 12 jam sebelum COD; selain itu 50% sewa hangus, deposit kembali penuh.",
    links: [{ label: "Pembatalan", href: "/rentals/cancellation" }],
  },
  {
    id: 6,
    title: "Bagaimana kalau pemilik tidak datang saat COD?",
    icon: <UserX className="size-4 text-ink" strokeWidth={1.75} />,
    content:
      "Tunggu 30 menit, lalu lapor dengan foto. Uang kembali penuh kalau tidak dibantah dalam 24 jam.",
    links: [{ label: "Lapor Tidak Hadir", href: "/rentals/cancellation" }],
  },
];

const OWNER_FAQ_ITEMS: AccordionItemData[] = [
  {
    id: 1,
    title: "Siapa saja yang boleh menyewakan alat di SewaKit?",
    icon: <Package className="size-4 text-ink" strokeWidth={1.75} />,
    content:
      "Siapa saja yang punya akun SewaKit, dan akunnya sama dengan akun menyewa. COD tetap di kampus Tel-U.",
    links: [{ label: "Mulai Sewakan Alat", href: "/login?redirect=/owner/items" }],
  },
  {
    id: 2,
    title: "Kapan pendapatan sewa bisa ditarik ke rekening bank?",
    icon: <Wallet className="size-4 text-forest" strokeWidth={1.75} />,
    content:
      "Setelah sewa selesai, pendapatan masuk ke Dompet dan bisa ditarik mulai Rp10.000.",
    links: [{ label: "Dompet", href: "/owner/wallet" }],
  },
  {
    id: 3,
    title: "Apa yang terjadi jika alat kembali dalam kondisi rusak atau komponen kurang?",
    icon: <Scale className="size-4 text-accent" strokeWidth={1.75} />,
    content:
      "Catat di checklist pengembalian; denda dipotong dari deposit, dan penyewa bisa mengajukan keberatan.",
    links: [{ label: "Serah Terima", href: "/handover" }],
  },
];

export default function HelpCenterPage() {
  return (
    <div className="min-h-screen text-ink">
      <PageHeader
        title="Bantuan"
        actions={
          <>
            <Button href="/catalog" variant="outline">
              <span>Lihat Katalog</span>
            </Button>
            <Button href="/login?redirect=/owner/items" variant="primary">
              <span>Sewakan Alat</span>
              <ArrowUpRight className="size-3.5" />
            </Button>
          </>
        }
      />

      <main className="page-container space-y-10 py-8 sm:py-10">
        {/* Dua Kolom FAQ: Penyewa & Pemilik */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="space-y-4 lg:col-span-7">
            <h2 className="text-xl font-bold tracking-tight text-ink">Untuk Penyewa</h2>
            <Accordion items={RENTER_FAQ_ITEMS} defaultOpenId={1} />
          </section>

          <section className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-bold tracking-tight text-ink">Untuk Pemilik</h2>
            <Accordion items={OWNER_FAQ_ITEMS} defaultOpenId={1} />
          </section>
        </div>
      </main>
    </div>
  );
}
