import { StatusBadge } from "@/app/handover/_components/Badges";
import ChecklistComparison from "@/app/handover/_components/ChecklistComparison";
import { formatRupiah } from "@/lib/format";
import type { Handover } from "@/lib/deposits";
import { formatDateTime } from "@/lib/rentals";
import PrivatePhoto from "./PrivatePhoto";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-mono font-semibold text-ink">{value}</dd>
    </div>
  );
}

function Photos({ title, checklist }: { title: string; checklist: Handover["pickupChecklist"] }) {
  if (!checklist || checklist.photos.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold text-ink">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {checklist.photos.map((photo) => (
          <PrivatePhoto key={photo.id} url={photo.url} name={photo.name} />
        ))}
      </div>
      {checklist.generalNote && (
        <p className="mt-2 text-xs text-ink-muted">Catatan: {checklist.generalNote}</p>
      )}
    </div>
  );
}

const BILL_TEXT = {
  UNPAID: "Menunggu dibayar penyewa. Setelah lunas, uangnya masuk ke saldo pemilik.",
  PAID: "Sudah dibayar penyewa dan masuk ke saldo pemilik.",
  WAIVED: "Dihapus admin.",
} as const;

/** Rincian deposit, denda, dan bukti kondisi barang untuk satu serah terima. */
export default function HandoverSummary({
  handover: h,
  showEvidence,
}: {
  handover: Handover;
  showEvidence: boolean;
}) {
  // Setelah Admin memutuskan, hitungan sistem tidak berlaku lagi.
  const isDecidedByAdmin = h.resolutionNote !== null;
  const hasDeposit = h.depositAmount > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-surface-muted pb-4">
        <div>
          <span className="font-mono text-xs font-bold text-ink-subtle">Pesanan #{h.rentalId}</span>
          <h2 className="mt-0.5 text-base font-bold text-ink">{h.itemName}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Penyewa: <strong className="text-ink">{h.renterName}</strong> • Pemilik:{" "}
            <strong className="text-ink">{h.ownerName}</strong>
          </p>
        </div>
        <StatusBadge status={h.status} />
      </div>

      <dl className="space-y-2.5 text-xs">
        <Row label="Deposit" value={formatRupiah(h.depositAmount)} />
        {h.returnClaimedAt && (
          <Row label="Penyewa mencatat pengembalian" value={formatDateTime(h.returnClaimedAt)} />
        )}
        {h.returnClaimDeniedAt && (
          <Row label="Disangkal pemilik" value={formatDateTime(h.returnClaimDeniedAt)} />
        )}
        {h.fineAmount !== null && (
          <>
            {!isDecidedByAdmin && (
              <>
                <Row
                  label={`Denda telat (${h.returnLateDays ?? 0} hari)`}
                  value={formatRupiah(h.lateFine ?? 0)}
                />
                <Row label="Denda rusak atau hilang" value={formatRupiah(h.damageFine ?? 0)} />
              </>
            )}
            <Row
              label={isDecidedByAdmin ? "Denda keputusan Admin" : `Total denda (maksimal ${formatRupiah(h.fineLimit)})`}
              value={formatRupiah(h.fineAmount)}
            />
            <div className="flex items-baseline justify-between gap-4 border-t border-surface-muted pt-3">
              <dt className="text-sm font-bold text-ink">
                {hasDeposit ? "Deposit kembali ke penyewa" : "Denda ditagihkan ke penyewa"}
              </dt>
              <dd className={`font-mono text-2xl font-bold ${hasDeposit ? "text-forest" : "text-ink"}`}>
                {formatRupiah(hasDeposit ? (h.depositRefund ?? 0) : h.fineAmount)}
              </dd>
            </div>
          </>
        )}
      </dl>

      {h.fineBill && (
        <p className="rounded-xl border border-hairline bg-canvas p-3.5 text-xs text-ink">
          <strong>Tagihan denda {formatRupiah(h.fineBill.amount)}:</strong> {BILL_TEXT[h.fineBill.status]}
          {h.fineBill.waiveReason && ` Alasan: ${h.fineBill.waiveReason}`}
        </p>
      )}

      {h.disputeReason && (
        <p className="rounded-xl border border-danger-border bg-danger-subtle p-3.5 text-xs text-danger">
          <strong>{h.returnChecklist ? "Keberatan penyewa:" : "Alasan diperiksa:"}</strong> {h.disputeReason}
        </p>
      )}
      {h.status === "SENGKETA" && !h.returnChecklist && (
        <p className="rounded-xl border border-warning-border bg-warning-subtle p-3.5 text-xs text-warning-ink">
          Pemilik belum mencatat barangnya kembali. Hubungi kedua pihak dulu; kontaknya ada di halaman Pengguna.
        </p>
      )}
      {h.resolutionNote && (
        <p className="rounded-xl border border-forest/25 bg-forest-subtle p-3.5 text-xs text-forest">
          <strong>Alasan keputusan Admin:</strong> {h.resolutionNote}
        </p>
      )}

      {showEvidence && (
        <div className="space-y-4">
          <ChecklistComparison
            components={h.components}
            pickup={h.pickupChecklist ?? undefined}
            returned={h.returnChecklist ?? undefined}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Photos title="Foto saat diambil" checklist={h.pickupChecklist} />
            <Photos title="Foto saat dikembalikan" checklist={h.returnChecklist} />
          </div>
        </div>
      )}
    </div>
  );
}
