"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useNow } from "@/components/rentals/Countdown";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import {
  NO_SHOW_WAIT_MINUTES,
  formatDateTime,
  reportNoShow,
  type Rental,
} from "@/lib/rentals";
import RentalSelect from "./RentalSelect";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** `rentals` tidak boleh kosong dan semuanya berstatus SIAP_COD. */
export default function NoShowForm({
  rentals,
  initialId,
  onDone,
  onConflict,
}: {
  rentals: Rental[];
  initialId: number | null;
  onDone: (message: string) => void;
  onConflict: () => void;
}) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [photo, setPhoto] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const now = useNow(10_000);

  const rental = rentals.find((r) => r.id === selectedId) ?? rentals[0];
  // Pelapor selalu pihak yang hadir, jadi yang absen adalah lawannya.
  const isRenterAbsent = rental.viewerRole === "OWNER";
  const opensAt = new Date(rental.codAt).getTime() + NO_SHOW_WAIT_MINUTES * 60_000;
  const isTooEarly = now < opensAt;
  const isPhotoTooLarge = photo !== null && photo.size > MAX_PHOTO_BYTES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !photo) return;
    setIsSubmitting(true);
    try {
      const reported = await reportNoShow(rental.id, photo, notes);
      onDone(
        `Laporan untuk pesanan #${reported.id} tercatat dan pesanan dibatalkan. Hak penyewa ${formatRupiah(reported.refundAmount ?? 0)}, hak pemilik ${formatRupiah(reported.ownerCompensation ?? 0)}.`,
      );
    } catch (err) {
      const error = toApiError(err);
      toast.error(error.message);
      if (error.status === 409) onConflict();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-8">
        <h2 className="mb-5 text-base font-bold text-ink">Lapor Tidak Hadir di Titik COD</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <RentalSelect
            id="no-show-rental"
            label="Pilih Pesanan Siap COD"
            rentals={rentals}
            value={rental.id}
            onChange={setSelectedId}
          />

          <p className="rounded-xl border border-accent/30 bg-accent-subtle p-4 text-xs text-ink">
            Anda melaporkan bahwa{" "}
            <strong>
              {isRenterAbsent ? `penyewa (${rental.renterName})` : `pemilik (${rental.ownerName})`}
            </strong>{" "}
            tidak datang. Laporan langsung membatalkan pesanan dan tidak bisa ditarik kembali.
          </p>

          <div>
            <label
              htmlFor="no-show-photo"
              className="mb-1.5 block text-xs font-semibold text-ink-muted"
            >
              Foto Anda di Lokasi COD (JPG, PNG, atau WebP, maks. 2 MB)
            </label>
            <input
              id="no-show-photo"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-2.5 text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-canvas focus:border-ink focus:outline-none"
            />
            {isPhotoTooLarge && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-accent-ink">
                Ukuran foto maksimal 2 MB.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="no-show-notes"
              className="mb-1.5 block text-xs font-semibold text-ink-muted"
            >
              Kronologi Kejadian
            </label>
            <textarea
              id="no-show-notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Sudah menunggu di Lobi Gedung TULT sejak pukul 10:00 WIB dan menghubungi via WhatsApp namun tidak aktif..."
              className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isTooEarly || !photo || isPhotoTooLarge}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-hairline disabled:text-ink-subtle"
          >
            <AlertTriangle className="size-4" />
            <span>Kirim Laporan</span>
          </button>
        </form>
      </div>

      <div className="h-fit space-y-4 rounded-2xl border border-hairline bg-surface p-6 lg:col-span-4">
        <h3 className="text-base font-bold text-ink">{rental.itemName}</h3>
        <p className="text-xs text-ink-muted">
          Titik COD: <strong className="text-ink">{rental.codLocation}</strong>
          <br />
          {formatDateTime(rental.codAt)}
        </p>

        <dl className="space-y-2.5 border-y border-surface-muted py-4 text-xs">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Kembali ke Penyewa</dt>
            <dd className="font-mono text-sm font-bold text-forest">
              {formatRupiah(rental.depositAmount + (isRenterAbsent ? 0 : rental.rentalCost))}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">Kompensasi Pemilik</dt>
            <dd className="font-mono text-sm font-bold text-accent-ink">
              {formatRupiah(isRenterAbsent ? rental.rentalCost : 0)}
            </dd>
          </div>
        </dl>

        <p className="text-xs leading-relaxed text-ink-muted">
          {isTooEarly
            ? `Laporan baru bisa dikirim mulai ${formatDateTime(new Date(opensAt).toISOString())}, yaitu ${NO_SHOW_WAIT_MINUTES} menit setelah waktu COD.`
            : `Sudah lebih dari ${NO_SHOW_WAIT_MINUTES} menit sejak waktu COD, jadi laporan bisa dikirim.`}
        </p>
      </div>
    </div>
  );
}
