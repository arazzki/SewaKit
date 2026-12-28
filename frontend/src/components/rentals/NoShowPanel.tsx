"use client";

import { useState } from "react";
import { toast } from "sonner";
import PrivatePhoto from "@/app/disputes/_components/PrivatePhoto";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { toApiError } from "@/lib/api";
import { formatDateTime, noShowPhotoUrl, objectNoShow, type Rental } from "@/lib/rentals";

/** Sama dengan batas di server. */
const MIN_REASON = 10;

/** Laporan tidak hadir yang belum selesai, termasuk form bantahan untuk pihak yang dilaporkan. */
export default function NoShowPanel({ rental, onChanged }: { rental: Rental; onChanged: () => void }) {
  const [reason, setReason] = useState("");
  const [isSending, setIsSending] = useState(false);
  const isAccused = rental.noShowParty === rental.viewerRole;
  const isDisputed = rental.noShowDisputedAt !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    try {
      await objectNoShow(rental.id, reason);
      toast.success("Bantahan terkirim. Admin akan memutuskan.");
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onChanged();
  };

  let message: string;
  if (isDisputed) {
    message = "Admin sedang memeriksa. Uang ditahan sampai ada keputusan.";
  } else {
    const deadline = rental.noShowDeadlineAt ? formatDateTime(rental.noShowDeadlineAt) : "batas waktunya";
    message = isAccused
      ? `Anda dilaporkan tidak datang. Kalau tidak benar, bantah sebelum ${deadline}. Tanpa bantahan, laporan dianggap benar.`
      : `Menunggu tanggapan pihak yang dilaporkan sampai ${deadline}. Setelah itu pesanan ditutup otomatis.`;
  }

  return (
    <Card className="space-y-4 border-danger-border p-6 text-xs">
      <h2 className="text-base font-bold text-ink">Laporan Tidak Hadir</h2>
      <p className="text-ink">{message}</p>
      {rental.cancelReason && (
        <p className="text-ink-muted">
          <strong className="text-ink">Keterangan:</strong> {rental.cancelReason}
        </p>
      )}
      {rental.hasNoShowPhoto && (
        <div>
          <PrivatePhoto url={noShowPhotoUrl(rental.id)} name="Foto pelapor di lokasi COD" />
        </div>
      )}
      {rental.noShowObjection && (
        <p className="text-ink-muted">
          <strong className="text-ink">Bantahan:</strong> {rental.noShowObjection}
        </p>
      )}
      {isAccused && !isDisputed && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="no-show-objection" className="block font-semibold text-ink">
            Kenapa laporan ini tidak benar? (minimal {MIN_REASON} karakter)
          </label>
          <textarea
            id="no-show-objection"
            rows={3}
            required
            minLength={MIN_REASON}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
          />
          <Button type="submit" variant="danger-solid" disabled={isSending}>
            {isSending ? "Mengirim..." : "Kirim Bantahan"}
          </Button>
        </form>
      )}
    </Card>
  );
}
