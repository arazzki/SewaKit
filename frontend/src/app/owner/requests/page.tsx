"use client";

import { useState } from "react";
import { CheckCircle2, MapPin, X, ArrowRight, Package, Wallet } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/PageHeader";
import { confirmAction } from "@/components/ConfirmDialog";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import CodProposalForm from "@/components/rentals/CodProposalForm";
import CodProposalPanel from "@/components/rentals/CodProposalPanel";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import RentalOutcome from "@/components/rentals/RentalOutcome";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import UserRating from "@/components/UserRating";
import { useRentals } from "@/components/rentals/useRentals";
import { toApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import {
  approveRental,
  formatDateTime,
  rejectRental,
  type Rental,
  type RentalStatus,
} from "@/lib/rentals";

const FILTERS: { label: string; statuses: readonly RentalStatus[] }[] = [
  { label: "Semua Permohonan", statuses: [] },
  { label: "Perlu Persetujuan", statuses: ["MENUNGGU_PERSETUJUAN"] },
  { label: "Menunggu Bayar Penyewa", statuses: ["DISETUJUI_MENUNGGU_BAYAR"] },
  { label: "Siap COD", statuses: ["SIAP_COD", "LAPORAN_NO_SHOW"] },
  {
    label: "Ditolak & Batal",
    statuses: ["DITOLAK", "DIBATALKAN_MANUAL", "BATAL_OTOMATIS_SISTEM", "BATAL_NO_SHOW"],
  },
];
const PENDING = FILTERS[1];

export default function OwnerIncomingRequestsPage() {
  const [filter, setFilter] = useState(FILTERS[0]);
  const list = useRentals("OWNER", filter.statuses);
  const pending = useRentals("OWNER", PENDING.statuses);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [proposingId, setProposingId] = useState<number | null>(null);
  const [rejectInput, setRejectInput] = useState<string>("");

  const refresh = () => {
    list.refresh();
    pending.refresh();
  };

  const decide = async (id: number, action: () => Promise<unknown>, message: string) => {
    setBusyId(id);
    try {
      await action();
      toast.success(message);
      setRejectingId(null);
      setRejectInput("");
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setBusyId(null);
      // Juga setelah gagal: statusnya mungkin sudah berubah, misalnya dibatalkan penyewa.
      refresh();
    }
  };

  const handleApprove = async (rental: Rental) => {
    const isConfirmed = await confirmAction({
      title: "Setujui pengajuan ini?",
      description: `${rental.renterName} menyewa ${rental.itemName} selama ${rental.totalDays} hari, ${rental.startDate} s/d ${rental.endDate}. Penyewa langsung bisa membayar.`,
      confirmLabel: "Ya, setujui",
      variant: "forest",
    });
    if (!isConfirmed) return;
    await decide(
      rental.id,
      () => approveRental(rental.id),
      "Pengajuan disetujui. Penyewa bisa membayar sekarang.",
    );
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title="Permohonan Masuk"
        actions={
          <>
            <Button href="/owner/items" variant="outline">
              <Package className="size-3.5" />
              <span>Barang Saya</span>
            </Button>
            <Button href="/owner/wallet" variant="outline" className="border-ink">
              <Wallet className="size-3.5 text-forest" />
              <span>Dompet</span>
            </Button>
          </>
        }
      />

      <main className="page-container flex-1 space-y-6 py-8">
        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((option) => (
              <Button
                key={option.label}
                variant={filter === option ? "primary" : "outline"}
                size="sm"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
              >
                <span>{option.label}</span>
                {option === PENDING && pending.total > 0 && (
                  <span className="rounded bg-warning-subtle px-1.5 py-0.5 font-mono text-xs font-bold text-warning-ink">
                    {pending.total}
                  </span>
                )}
              </Button>
            ))}
          </div>
        </div>

        {list.isLoading && <RentalLoading />}

        {list.error && (
          <RentalError error={list.error} redirect="/owner/requests" onRetry={list.refresh} />
        )}

        {!list.isLoading && !list.error && list.rentals.length === 0 && (
          <RentalEmpty title="Belum ada permohonan pada filter ini">
            Permohonan baru dari mahasiswa penyewa akan muncul di sini.
          </RentalEmpty>
        )}

        {!list.error && (
          <div className="space-y-4">
            {list.rentals.map((rental) => (
              <Card key={rental.id} className="p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-surface-muted pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md border border-hairline bg-canvas px-2.5 py-1 font-mono text-xs font-bold text-ink">
                      #{rental.id}
                    </span>
                    <span className="text-xs text-ink-subtle">
                      Diajukan {formatDateTime(rental.createdAt)}
                    </span>
                  </div>
                  <RentalStatusBadge rental={rental} />
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  <div className="space-y-2 lg:col-span-2">
                    <h2 className="text-base font-bold text-ink">{rental.itemName}</h2>
                    <div className="grid grid-cols-1 gap-3 pt-1 text-xs text-ink-muted sm:grid-cols-2">
                      <div>
                        <span className="block text-xs text-ink-subtle">Penyewa</span>
                        <strong className="block text-ink">{rental.renterName}</strong>
                        <UserRating userId={rental.renterId} rating={rental.renterRating} />
                      </div>
                      <div>
                        <span className="block text-xs text-ink-subtle">Jadwal Sewa</span>
                        <strong className="font-mono text-accent-ink">
                          {rental.startDate} s/d {rental.endDate} ({rental.totalDays} hari)
                        </strong>
                      </div>
                      <div>
                        <span className="block text-xs text-ink-subtle">
                          Lokasi &amp; Jam COD
                        </span>
                        <strong className="text-ink">
                          {rental.codLocation} ({formatDateTime(rental.codAt)})
                        </strong>
                      </div>
                      <div>
                        <span className="block text-xs text-ink-subtle">
                          Pendapatan Sewa &amp; Jaminan
                        </span>
                        <strong className="font-mono text-ink">
                          Sewa {formatRupiah(rental.rentalCost)}
                          {rental.depositAmount > 0
                            ? ` + Deposit ${formatRupiah(rental.depositAmount)}`
                            : `, tanpa deposit (denda maks ${formatRupiah(rental.fineLimit)})`}
                        </strong>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-surface-muted bg-surface-subtle p-3 text-xs text-ink-muted">
                      <span className="font-semibold text-ink">Keperluan penyewa:</span>{" "}
                      &ldquo;{rental.purposeNote}&rdquo;
                    </div>

                    <RentalOutcome rental={rental} />
                    <CodProposalPanel rental={rental} onChanged={refresh} />
                  </div>

                  <div className="flex flex-col justify-center gap-2.5 border-t border-surface-muted pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                    {rental.status === "MENUNGGU_PERSETUJUAN" ? (
                      <>
                        <Button
                          variant="forest"
                          disabled={busyId !== null}
                          onClick={() => void handleApprove(rental)}
                          className="w-full font-semibold"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>Setujui Pengajuan</span>
                        </Button>
                        <Button
                          variant="outline"
                          disabled={busyId !== null}
                          onClick={() => {
                            setProposingId(rental.id);
                            setRejectingId(null);
                          }}
                          className="w-full font-semibold"
                        >
                          <MapPin className="size-3.5" />
                          <span>Usulkan Titik Lain</span>
                        </Button>
                        <Button
                          variant="danger"
                          disabled={busyId !== null}
                          onClick={() => {
                            setRejectingId(rental.id);
                            setProposingId(null);
                            setRejectInput("");
                          }}
                          className="w-full font-semibold"
                        >
                          <X className="size-3.5" />
                          <span>Tolak Pengajuan</span>
                        </Button>
                      </>
                    ) : (
                      <Button
                        href={`/rentals/${rental.id}`}
                        variant={rental.status === "SIAP_COD" ? "default" : "outline"}
                        className="w-full"
                      >
                        <span>
                          {rental.status === "SIAP_COD"
                            ? "Buka Kontak & COD"
                            : "Lihat Detail Pesanan"}
                        </span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    )}

                    {rental.status === "MENUNGGU_PERSETUJUAN" && proposingId === rental.id && (
                      <CodProposalForm
                        rental={rental}
                        onDone={(isSent) => {
                          if (isSent) setProposingId(null);
                          refresh();
                        }}
                        onCancel={() => setProposingId(null)}
                      />
                    )}

                    {rental.status === "MENUNGGU_PERSETUJUAN" && rejectingId === rental.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          decide(
                            rental.id,
                            () => rejectRental(rental.id, rejectInput),
                            "Pengajuan ditolak. Jadwalnya dibuka kembali.",
                          );
                        }}
                        className="mt-2 space-y-2 rounded-xl border border-hairline bg-surface-subtle p-3"
                      >
                        <Input
                          type="text"
                          value={rejectInput}
                          onChange={(e) => setRejectInput(e.target.value)}
                          maxLength={500}
                          aria-label="Alasan penolakan"
                          placeholder="Tulis alasan penolakan singkat..."
                          className="h-9 text-xs"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            variant="danger-solid"
                            size="xs"
                            disabled={busyId !== null}
                            className="flex-1"
                          >
                            <X className="size-3.5" />
                            Konfirmasi Tolak
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={busyId !== null}
                            onClick={() => setRejectingId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {list.hasMore && (
          <div className="flex justify-center">
            <Button
              onClick={list.loadMore}
              disabled={list.isLoadingMore}
              variant="outline"
              size="sm"
            >
              Muat Lebih Banyak
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
