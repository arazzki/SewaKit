"use client";

import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { confirmAction, type ConfirmOptions } from "@/components/ConfirmDialog";
import Button from "@/components/ui/button";
import { toApiError } from "@/lib/api";
import { acceptCod, declineCod, formatDateTime, type Rental } from "@/lib/rentals";

/** Usulan titik COD yang belum dijawab, dengan tombol jawaban untuk pihak yang menerimanya. */
export default function CodProposalPanel({ rental, onChanged }: { rental: Rental; onChanged: () => void }) {
  const [isSending, setIsSending] = useState(false);
  const proposal = rental.codProposal;
  if (!proposal) return null;

  const isMine = proposal.by === rental.viewerRole;
  const isRequest = rental.status === "MENUNGGU_PERSETUJUAN";
  const canAnswer = !isMine && (isRequest || rental.canChangeCod);
  const proposerName = proposal.by === "OWNER" ? rental.ownerName : rental.renterName;

  const place = `${proposal.location} (${formatDateTime(proposal.codAt)})`;

  const answer = async (confirmation: ConfirmOptions, action: typeof acceptCod, message: string) => {
    if (!(await confirmAction(confirmation))) return;
    setIsSending(true);
    try {
      await action(rental.id, proposal);
      toast.success(message);
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onChanged();
  };

  return (
    <section className="space-y-3 rounded-xl border border-warning-border bg-warning-subtle p-4 text-xs text-ink">
      <h3 className="text-sm font-bold text-ink">
        {isMine ? "Usulan Anda belum dijawab" : `${proposerName} mengusulkan titik COD lain`}
      </h3>
      <dl className="space-y-1.5">
        <div>
          <dt className="inline text-ink-muted">Sekarang: </dt>
          <dd className="inline break-words">
            {rental.codLocation} ({formatDateTime(rental.codAt)})
          </dd>
        </div>
        <div>
          <dt className="inline text-ink-muted">Usulan: </dt>
          <dd className="inline break-words font-bold">
            {place}
          </dd>
        </div>
      </dl>
      {proposal.note && <p className="break-words">&ldquo;{proposal.note}&rdquo;</p>}

      {canAnswer ? (
        <>
          {isRequest && (
            <p>Kalau setuju, pengajuan ini langsung disetujui dan bisa dibayar.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="forest"
              size="sm"
              disabled={isSending}
              onClick={() =>
                answer(
                  {
                    title: "Setujui titik COD ini?",
                    description: `COD pindah ke ${place}.${isRequest ? " Pengajuan sewanya langsung disetujui dan bisa dibayar." : ""}`,
                    confirmLabel: "Ya, setujui",
                    variant: "forest",
                  },
                  acceptCod,
                  isRequest ? "Titik COD disepakati. Silakan bayar." : "Titik COD sudah diubah.",
                )
              }
            >
              <CheckCircle2 className="size-3.5" />
              Setuju
            </Button>
            {isRequest ? (
              <Button href={`/rentals/cancellation?rental=${rental.id}`} variant="danger" size="sm">
                <X className="size-3.5" />
                Batalkan Pengajuan
              </Button>
            ) : (
              <Button
                variant="danger"
                size="sm"
                disabled={isSending}
                onClick={() =>
                  answer(
                    {
                      title: "Tolak usulan ini?",
                      description: `COD tetap di ${rental.codLocation} (${formatDateTime(rental.codAt)}).`,
                      confirmLabel: "Ya, tolak",
                      variant: "danger-solid",
                    },
                    declineCod,
                    "Usulan ditolak. Titik COD tetap.",
                  )
                }
              >
                <X className="size-3.5" />
                Tolak
              </Button>
            )}
          </div>
        </>
      ) : (
        <p>Titik COD sekarang tetap berlaku sampai usulannya disetujui.</p>
      )}
    </section>
  );
}
