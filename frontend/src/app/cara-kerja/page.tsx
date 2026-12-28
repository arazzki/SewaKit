import type { Metadata } from "next";
import {
  ArrowUpRight,
  CalendarCheck,
  CreditCard,
  Inbox,
  KeyRound,
  MapPin,
  PackagePlus,
  RotateCcw,
  ScanLine,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import SectionHeading from "@/components/ui/section-heading";
import { COD_POINTS } from "@/lib/cod";

export const metadata: Metadata = {
  title: "Cara Kerja - SewaKit",
  description:
    "Langkah menyewa dan menyewakan alat di SewaKit, dari pengajuan sampai deposit kembali.",
};

interface Step {
  title: string;
  detail: string;
  limit?: string;
  icon: LucideIcon;
}

const RENTER_STEPS: Step[] = [
  {
    title: "Ajukan tanggal sewa",
    detail: "Pilih alat dan tanggalnya. Jadwal ditahan untuk Anda sambil menunggu jawaban pemilik.",
    limit: "Ditahan 24 jam",
    icon: CalendarCheck,
  },
  {
    title: "Bayar sewa dan deposit",
    detail: "Setelah disetujui, bayar lewat DANA, GoPay, ShopeePay, atau kartu. Uangnya ditahan sampai alat kembali.",
    limit: "Batas 2 jam",
    icon: CreditCard,
  },
  {
    title: "Ketemuan dan cek alat",
    detail: "Isi checklist kondisi alat di titik COD, lalu tunjukkan kode serah terima ke pemilik.",
    icon: ScanLine,
  },
  {
    title: "Kembalikan alat",
    detail: "Pemilik mengecek kondisinya dan Anda mengonfirmasi. Deposit kembali setelah dikurangi denda, kalau ada.",
    icon: RotateCcw,
  },
];

const OWNER_STEPS: Step[] = [
  {
    title: "Pasang barang",
    detail: "Isi foto, harga per hari, deposit, dan titik COD. Barang langsung tampil di katalog.",
    icon: PackagePlus,
  },
  {
    title: "Jawab pengajuan",
    detail: "Setujui atau tolak pengajuan yang masuk. Kalau tidak dijawab, pengajuan batal otomatis.",
    limit: "Batas 24 jam",
    icon: Inbox,
  },
  {
    title: "Serahkan alat",
    detail: "Ketemuan di titik COD, lalu masukkan kode serah terima yang ditunjukkan penyewa.",
    icon: KeyRound,
  },
  {
    title: "Terima alat dan uang sewa",
    detail: "Isi checklist pengembalian. Setelah selesai, uang sewa masuk ke saldo dan bisa ditarik.",
    icon: Wallet,
  },
];

function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((step, index) => {
        const Icon = step.icon;
        return (
          <li key={step.title} className="flex">
            <Card className="flex w-full flex-col p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="flex size-10 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink">
                  <Icon className="size-4.5" strokeWidth={1.6} />
                </span>
                {step.limit && <Badge variant="neutral">{step.limit}</Badge>}
              </div>
              <h3 className="text-base font-bold text-ink">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{step.detail}</p>
            </Card>
          </li>
        );
      })}
    </ol>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen text-ink">
      <PageHeader
        eyebrow="Cara Kerja"
        title="Cara Kerja Sewa di SewaKit"
        description="Satu akun bisa dipakai untuk menyewa dan menyewakan."
        actions={
          <>
            <Button href="/bantuan" variant="outline">
              Lihat Aturan Lengkap
            </Button>
            <Button href="/catalog">
              <span>Cari Alat</span>
              <ArrowUpRight className="size-3.5" />
            </Button>
          </>
        }
      />

      <main className="page-container space-y-12 py-10">
        <section>
          <SectionHeading eyebrow="Penyewa" title="Kalau Anda menyewa" />
          <Steps steps={RENTER_STEPS} />
        </section>

        <section>
          <SectionHeading
            eyebrow="Pemilik alat"
            title="Kalau Anda menyewakan"
            action={
              <Button href="/owner/items" variant="outline">
                <span>Sewakan Alat</span>
                <ArrowUpRight className="size-3.5" />
              </Button>
            }
          />
          <Steps steps={OWNER_STEPS} />
        </section>

        <section>
          <SectionHeading eyebrow="Titik COD" title="Tempat ketemuan di kampus" />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COD_POINTS.map((point) => (
              <li
                key={point.label}
                className="glass-panel-subtle flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium text-ink"
              >
                <MapPin className="size-4 shrink-0 text-accent" />
                {point.label}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
