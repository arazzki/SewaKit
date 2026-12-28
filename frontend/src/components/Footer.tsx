import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-ink/92 text-ink-inverse-subtle backdrop-blur-2xl">
      <div className="page-container py-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-3">
            <BrandLogo size="md" theme="dark" showTagline={false} />
            <p className="text-sm">Sewa alat antar mahasiswa Telkom University.</p>
          </div>

          <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Link href="/catalog" className="transition hover:text-canvas">
              Katalog
            </Link>
            <Link href="/cara-kerja" className="transition hover:text-canvas">
              Cara Kerja
            </Link>
            <Link href="/owner/items" className="transition hover:text-canvas">
              Sewakan Alat
            </Link>
            <Link href="/reviews" className="transition hover:text-canvas">
              Ulasan
            </Link>
            <Link href="/bantuan" className="transition hover:text-canvas">
              Bantuan
            </Link>
          </nav>
        </div>

        <p className="mt-8 border-t border-ink-border pt-6 text-xs">© 2026 SewaKit</p>
      </div>
    </footer>
  );
}
