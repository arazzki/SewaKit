import Link from "next/link";
import { Star } from "lucide-react";
import { cx } from "@/utils/cx";

/** Rata-rata semua ulasan yang diterima seseorang, sebagai pemilik maupun penyewa. */
export interface Reputation {
  average: number;
  total: number;
}

/** Rating seseorang, dengan tautan ke ulasannya kalau sudah ada. */
export default function UserRating({
  userId,
  rating,
  className,
}: {
  userId: number;
  rating: Reputation;
  className?: string;
}) {
  if (rating.total === 0) {
    return <span className={cx("block text-xs text-ink-muted", className)}>Belum ada ulasan</span>;
  }

  return (
    <Link
      href={`/reviews?user=${userId}`}
      className={cx(
        "inline-flex items-center gap-1 text-xs font-semibold text-ink underline-offset-2 hover:underline",
        className,
      )}
    >
      <Star className="size-3.5 fill-accent text-accent" aria-hidden />
      <span>
        {rating.average.toFixed(1)} ({rating.total} ulasan)
      </span>
    </Link>
  );
}
