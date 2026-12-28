import Badge, { type BadgeVariant } from "@/components/ui/badge";
import Countdown from "@/components/rentals/Countdown";
import { activeDeadline, type Rental, type RentalStatus } from "@/lib/rentals";

export const RENTAL_STATUS: Record<RentalStatus, { label: string; variant: BadgeVariant }> = {
  MENUNGGU_PERSETUJUAN: { label: "Menunggu Persetujuan", variant: "hold" },
  DISETUJUI_MENUNGGU_BAYAR: { label: "Menunggu Pembayaran", variant: "accent" },
  SIAP_COD: { label: "Lunas - Siap COD", variant: "available" },
  DITOLAK: { label: "Ditolak Pemilik", variant: "rented" },
  DISEWA: { label: "Sedang Disewa", variant: "available" },
  MENUNGGU_KONFIRMASI_PENGEMBALIAN: { label: "Menunggu Konfirmasi Kembali", variant: "hold" },
  SELESAI: { label: "Selesai", variant: "neutral" },
  SENGKETA: { label: "Dalam Sengketa", variant: "danger" },
  DIBATALKAN_MANUAL: { label: "Dibatalkan", variant: "rented" },
  BATAL_OTOMATIS_SISTEM: { label: "Batal Otomatis", variant: "rented" },
  LAPORAN_NO_SHOW: { label: "Dilaporkan Tidak Hadir", variant: "danger" },
  BATAL_NO_SHOW: { label: "Batal - Tidak Hadir COD", variant: "danger" },
};

export default function RentalStatusBadge({ rental }: { rental: Rental }) {
  const { label, variant } = RENTAL_STATUS[rental.status];
  const deadline = activeDeadline(rental);

  return (
    <Badge variant={variant} dot>
      <span>
        {label}
        {deadline && (
          <>
            {" ("}
            <Countdown until={deadline} />)
          </>
        )}
      </span>
    </Badge>
  );
}
