import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatRupiah } from "@/lib/format";
import type { Rental } from "@/lib/rentals";

const CANCELLED_BY = { RENTER: "penyewa", OWNER: "pemilik", SYSTEM: "sistem" } as const;

/** Alasan penolakan atau pembatalan beserta pembagian uangnya. Kosong untuk sewa yang masih berjalan. */
export default function RentalOutcome({ rental }: { rental: Rental }) {
  const pathname = usePathname();
  let summary: string;

  if (rental.status === "DITOLAK") {
    summary = "Ditolak pemilik.";
  } else if (rental.noShowParty && rental.noShowResolutionNote) {
    summary = `Admin memutuskan ${rental.noShowParty === "RENTER" ? "penyewa" : "pemilik"} tidak hadir saat COD.`;
  } else if (rental.noShowParty) {
    summary = `${rental.noShowParty === "RENTER" ? "Penyewa" : "Pemilik"} dilaporkan tidak datang saat COD.`;
  } else if (rental.cancelledBy) {
    summary = `Dibatalkan oleh ${CANCELLED_BY[rental.cancelledBy]}.`;
  } else {
    return null;
  }

  const reason = rental.rejectReason ?? rental.noShowResolutionNote ?? rental.cancelReason;

  return (
    <div className="mt-3 rounded-xl border border-accent/30 bg-accent-subtle p-3 text-xs text-accent-ink">
      <p>
        <strong>{summary}</strong> {reason && <>Alasan: {reason}</>}
      </p>
      {rental.paidAt && rental.refundAmount !== null && (
        <p className="mt-1">
          Hak penyewa {formatRupiah(rental.refundAmount)}, hak pemilik{" "}
          {formatRupiah(rental.ownerCompensation ?? 0)}.
          {rental.viewerRole === "RENTER" && rental.refundAmount > 0 && pathname !== "/payments" && (
            <>
              {" "}
              <Link href={`/payments?rental=${rental.id}`} className="font-semibold underline">
                Cek pengembalian dana
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}
