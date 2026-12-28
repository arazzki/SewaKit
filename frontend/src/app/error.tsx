"use client";

import { useEffect } from "react";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page-container flex flex-1 items-center justify-center py-16">
      <Card className="w-full max-w-md p-8 text-center" role="alert">
        <h1 className="text-xl font-bold text-ink">Ada yang bermasalah</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Halaman ini gagal ditampilkan. Coba lagi, atau kembali ke Beranda.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Button onClick={() => retry()}>Coba Lagi</Button>
          <Button href="/" variant="outline">
            Ke Beranda
          </Button>
        </div>
      </Card>
    </main>
  );
}
