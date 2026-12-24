"use client";

import type { ReactNode } from "react";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { RentalLoading } from "@/components/rentals/RentalNotice";
import { useRentalSession } from "@/context/RentalSessionContext";

/** Isi halaman admin baru dimuat setelah sesi terbukti admin. API tetap mengecek ulang. */
export default function AdminOnly({ children }: { children: ReactNode }) {
  const { session, isHydrating } = useRentalSession();

  if (isHydrating) return <RentalLoading />;
  if (session.role === "moderator") return children;

  const isGuest = session.role === "guest";
  return (
    <Card className="py-14 text-center" role="alert">
      <p className="mb-4 text-sm font-medium text-ink-muted">
        {isGuest
          ? "Masuk sebagai moderator untuk membuka halaman ini."
          : "Halaman ini khusus moderator."}
      </p>
      <Button href={isGuest ? "/login" : "/catalog"} size="sm">
        {isGuest ? "Masuk" : "Ke Katalog"}
      </Button>
    </Card>
  );
}
