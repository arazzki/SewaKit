import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-ink/92 text-ink-inverse-subtle backdrop-blur-2xl">
      <div className="page-container py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <BrandLogo size="md" theme="dark" showTagline />
            <p className="max-w-sm text-sm leading-relaxed text-ink-inverse-subtle">
              Platform sewa alat praktikum, kamera, dan perlengkapan kegiatan mahasiswa Telkom University.
            </p>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-canvas">
              Kategori Alat
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/catalog?category=iot-elektronika" className="transition hover:text-canvas">
                  IoT dan Elektronika
                </Link>
              </li>
              <li>
                <Link href="/catalog?category=komputer-multimedia" className="transition hover:text-canvas">
                  Komputer dan Multimedia
                </Link>
              </li>
              <li>
                <Link href="/catalog?category=akademik" className="transition hover:text-canvas">
                  Perlengkapan Akademik
                </Link>
              </li>
              <li>
                <Link href="/catalog?category=acara-kegiatan" className="transition hover:text-canvas">
                  Acara dan Kegiatan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-canvas">
              Untuk Penyewa
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/rentals/request" className="transition hover:text-canvas">
                  Ajukan Sewa
                </Link>
              </li>
              <li>
                <Link href="/payments" className="transition hover:text-canvas">
                  Pembayaran
                </Link>
              </li>
              <li>
                <Link href="/handover" className="transition hover:text-canvas">
                  Serah Terima
                </Link>
              </li>
              <li>
                <Link href="/disputes" className="transition hover:text-canvas">
                  Deposit &amp; Klaim
                </Link>
              </li>
              <li>
                <Link href="/rentals/cancellation" className="transition hover:text-canvas">
                  Pembatalan
                </Link>
              </li>
              <li>
                <Link href="/cara-kerja" className="transition hover:text-canvas">
                  Cara Kerja
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-4 text-sm font-semibold text-canvas">
              Pemilik &amp; Bantuan
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/owner/requests" className="transition hover:text-canvas">
                  Permohonan Masuk
                </Link>
              </li>
              <li>
                <Link href="/owner/items" className="transition hover:text-canvas">
                  Barang Saya
                </Link>
              </li>
              <li>
                <Link href="/owner/wallet" className="transition hover:text-canvas">
                  Dompet
                </Link>
              </li>
              <li>
                <Link href="/reviews" className="transition hover:text-canvas">
                  Ulasan
                </Link>
              </li>
              <li>
                <Link href="/bantuan" className="transition hover:text-canvas">
                  Bantuan
                </Link>
              </li>
              <li>
                <Link href="/admin/dashboard" className="transition hover:text-canvas">
                  Dashboard Moderator
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-ink-border pt-6 text-xs text-ink-inverse-subtle sm:flex-row">
          <p>
            © 2026 SewaKit - S1 Teknologi Informasi, Telkom University.
          </p>
          <div className="flex items-center gap-2 text-xs text-ink-inverse-muted">
            <ShieldCheck className="size-4 text-accent" />
            <span>Transaksi dilindungi rekening bersama</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
