import type { Metadata } from "next";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";

export const metadata: Metadata = { title: "Halaman tidak ditemukan - SewaKit" };

export default function NotFound() {
  return (
    <main className="page-container flex flex-1 items-center justify-center py-16">
      <Card className="w-full max-w-md p-8 text-center">
        <p className="font-mono text-sm font-semibold text-accent-ink">404</p>
        <h1 className="mt-1 text-xl font-bold text-ink">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-ink-muted">Alamatnya mungkin salah atau halamannya sudah dipindah.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Button href="/">Ke Beranda</Button>
          <Button href="/catalog" variant="outline">
            Lihat Katalog
          </Button>
        </div>
      </Card>
    </main>
  );
}
