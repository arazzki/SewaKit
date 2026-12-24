import type { ReactNode } from "react";
import { Inbox, Loader2 } from "lucide-react";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import type { ApiError } from "@/lib/api";

export function RentalLoading() {
  return (
    <div className="flex justify-center py-14" role="status" aria-label="Memuat data sewa">
      <Loader2 className="size-6 animate-spin text-ink-subtle" />
    </div>
  );
}

export function RentalError({
  error,
  redirect,
  onRetry,
}: {
  error: ApiError;
  /** Halaman tujuan setelah masuk. */
  redirect: string;
  onRetry: () => void;
}) {
  const needsLogin = error.status === 401;

  return (
    <Card className="py-14 text-center" role="alert">
      <p className="mb-4 text-sm font-medium text-ink-muted">
        {needsLogin ? "Masuk untuk melihat data sewa Anda." : error.message}
      </p>
      {needsLogin ? (
        <Button href={`/login?redirect=${encodeURIComponent(redirect)}`} size="sm">
          Masuk
        </Button>
      ) : (
        <Button onClick={onRetry} variant="outline" size="sm">
          Coba Lagi
        </Button>
      )}
    </Card>
  );
}

export function RentalEmpty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card className="py-14 text-center">
      <Inbox className="mx-auto mb-2 size-6 text-ink-subtle" />
      <p className="text-sm font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 text-xs text-ink-subtle">{children}</p>}
    </Card>
  );
}
