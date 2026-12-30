"use client";

import { useState } from "react";
import { toast } from "sonner";
import PrivatePhoto from "@/app/disputes/_components/PrivatePhoto";
import { confirmAction } from "@/components/ConfirmDialog";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Pagination from "@/components/ui/pagination";
import { fetchNoShows, resolveNoShow, type NoShowCase } from "@/lib/admin";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import { formatDateTime, noShowPhotoUrl, type RentalParty } from "@/lib/rentals";
import { useAdminQueue } from "../../_components/useAdminQueue";

function Decision({ item, onDone }: { item: NoShowCase; onDone: () => void }) {
  const [absent, setAbsent] = useState<RentalParty | null>(null);
  const [note, setNote] = useState("");
  const [isSending, setIsSending] = useState(false);

  const choices: { party: RentalParty; label: string; result: string }[] = [
    {
      party: "RENTER",
      label: `Penyewa (${item.renterName})`,
      result: `Pemilik dapat ${formatRupiah(item.rentalCost)}${
        item.depositAmount > 0 ? `, deposit ${formatRupiah(item.depositAmount)} kembali ke penyewa` : ""
      }.`,
    },
    {
      party: "OWNER",
      label: `Pemilik (${item.ownerName})`,
      result: `Penyewa dapat kembali semuanya, ${formatRupiah(item.rentalCost + item.depositAmount)}.`,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const choice = choices.find(({ party }) => party === absent);
    if (!choice) return;
    const isConfirmed = await confirmAction({
      title: `${choice.label} tidak hadir?`,
      description: `Pesanan #${item.id}, ${item.itemName}. ${choice.result} Uangnya langsung dibagi dan keputusan ini tidak bisa diubah lagi.`,
      confirmLabel: "Ya, putuskan",
    });
    if (!isConfirmed) return;
    setIsSending(true);
    try {
      await resolveNoShow(item.id, choice.party, note);
      toast.success("Laporan diputuskan. Kedua pihak sudah dikabari.");
    } catch (error) {
      toast.error(toApiError(error).message);
    }
    setIsSending(false);
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t border-surface-muted pt-5 text-xs">
      <fieldset>
        <legend className="mb-2 font-semibold text-ink">Siapa yang tidak hadir?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {choices.map(({ party, label, result }) => (
            <label
              key={party}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 ${
                absent === party ? "border-ink bg-surface-subtle" : "border-hairline bg-surface"
              }`}
            >
              <input
                type="radio"
                name={`absent-${item.id}`}
                required
                checked={absent === party}
                onChange={() => setAbsent(party)}
                className="mt-1 accent-ink"
              />
              <span>
                <strong className="block text-ink">{label}</strong>
                <span className="text-ink-muted">{result}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`note-${item.id}`} className="mb-1.5 block font-semibold text-ink">
          Alasan keputusan (dikirim ke kedua pihak)
        </label>
        <textarea
          id={`note-${item.id}`}
          rows={3}
          required
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
        />
      </div>
      <Button type="submit" disabled={isSending || !absent}>
        {isSending ? "Menyimpan..." : "Simpan Keputusan"}
      </Button>
    </form>
  );
}

function Summary({ item }: { item: NoShowCase }) {
  const partyLabel = item.reportedParty === "RENTER" ? "Penyewa" : "Pemilik";

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono text-xs font-bold text-ink-subtle">Pesanan #{item.id}</span>
          <h2 className="mt-0.5 text-base font-bold text-ink">{item.itemName}</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Penyewa: <strong className="text-ink">{item.renterName}</strong> • Pemilik:{" "}
            <strong className="text-ink">{item.ownerName}</strong>
          </p>
          <p className="text-xs text-ink-muted">
            COD {formatDateTime(item.codAt)} di {item.codLocation}
          </p>
        </div>
        <Badge variant={item.needsDecision ? "danger" : "neutral"} dot>
          {item.needsDecision ? "Perlu Diputuskan" : "Selesai"}
        </Badge>
      </div>

      <dl className="space-y-3 text-xs">
        <div>
          <dt className="font-semibold text-ink">
            {item.needsDecision
              ? item.reportedParty
                ? `${partyLabel} dilaporkan tidak hadir`
                : "Serah terima menggantung"
              : `Diputuskan: ${partyLabel.toLowerCase()} tidak hadir`}
          </dt>
          <dd className="mt-0.5 text-ink-muted">{item.notes ?? "Pelapor tidak menulis kronologi."}</dd>
        </div>
        {item.objection && (
          <div>
            <dt className="font-semibold text-ink">Bantahan</dt>
            <dd className="mt-0.5 text-ink-muted">{item.objection}</dd>
          </div>
        )}
        <div>
          <dt className="font-semibold text-ink">Checklist penyewa</dt>
          <dd className="mt-0.5 text-ink-muted">
            {item.renterCheckedItem
              ? "Sudah diisi sebelum laporan, jadi penyewa kemungkinan hadir."
              : "Belum diisi."}
          </dd>
        </div>
        {item.resolutionNote && (
          <div>
            <dt className="font-semibold text-ink">Alasan keputusan</dt>
            <dd className="mt-0.5 text-ink-muted">{item.resolutionNote}</dd>
          </div>
        )}
      </dl>

      {item.hasPhoto && (
        <div>
          <PrivatePhoto url={noShowPhotoUrl(item.id)} name="Foto pelapor di lokasi COD" />
        </div>
      )}
    </>
  );
}

/** Laporan yang dibantah atau serah terima yang menggantung. */
export default function NoShowQueue() {
  const { result, error, setPage, reload } = useAdminQueue(fetchNoShows);

  if (error) return <RentalError error={error} redirect="/admin/no-shows" onRetry={reload} />;
  if (!result) return <RentalLoading />;
  if (result.data.length === 0) {
    return (
      <RentalEmpty title="Tidak ada laporan yang perlu diputuskan">
        Laporan yang tidak dibantah dalam 24 jam selesai otomatis.
      </RentalEmpty>
    );
  }

  return (
    <>
      {result.data.map((item) => (
        <Card key={item.id} className="space-y-5 p-6">
          <Summary item={item} />
          {item.needsDecision && <Decision item={item} onDone={reload} />}
        </Card>
      ))}
      <Pagination current={result.meta.current_page} last={result.meta.last_page} onChange={setPage} />
    </>
  );
}
