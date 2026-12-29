"use client";

import { useEffect, useState } from "react";
import {
  Lock,
  Unlock,
  MapPin,
  MessageSquare,
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Star,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Stepper, { type StepItem } from "@/components/ui/stepper";
import CodProposalForm from "@/components/rentals/CodProposalForm";
import CodProposalPanel from "@/components/rentals/CodProposalPanel";
import { RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import NoShowPanel from "@/components/rentals/NoShowPanel";
import RentalOutcome from "@/components/rentals/RentalOutcome";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { toApiError, type ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import {
  fetchRental,
  formatDateTime,
  type Rental,
  type RentalStatus,
} from "@/lib/rentals";

const ORDER_STEPS: readonly StepItem[] = [
  {
    key: "MENUNGGU_PERSETUJUAN",
    code: "Tahap 1",
    label: "Persetujuan Pemilik",
    description: "Jadwal ditahan maks. 24 jam",
  },
  {
    key: "DISETUJUI_MENUNGGU_BAYAR",
    code: "Tahap 2",
    label: "Pembayaran",
    description: "Sewa + deposit via e-wallet/kartu",
  },
  {
    key: "SIAP_COD",
    code: "Tahap 3",
    label: "Kontak & Ambil COD",
    description: "WhatsApp terbuka & cek fisik",
  },
];

/** Status setelah barang diserahkan; ketiga tahap di atas sudah lewat. */
const AFTER_COD: readonly RentalStatus[] = [
  "DISEWA",
  "MENUNGGU_KONFIRMASI_PENGEMBALIAN",
  "SELESAI",
  "SENGKETA",
];

/** Masih ada langkah atau riwayat di halaman serah terima. */
const HAS_HANDOVER: readonly RentalStatus[] = ["SIAP_COD", ...AFTER_COD];

function getStepIndex(rental: Rental): number {
  if (AFTER_COD.includes(rental.status)) return ORDER_STEPS.length;
  if (rental.paidAt) return 2;
  return rental.paymentExpiresAt ? 1 : 0;
}

const isCancellable = (rental: Rental) =>
  rental.status === "DISETUJUI_MENUNGGU_BAYAR" ||
  rental.status === "SIAP_COD" ||
  (rental.status === "MENUNGGU_PERSETUJUAN" && rental.viewerRole === "RENTER");

/** 0812..., +62812..., atau 62812... menjadi 62812... */
const whatsAppNumber = (phone: string) =>
  phone.replace(/\D/g, "").replace(/^(0|62)?/, "62");

export default function RentalDetailClient({ id }: { id: string }) {
  const [rental, setRental] = useState<Rental | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isProposing, setIsProposing] = useState(false);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let isStale = false;

    fetchRental(id)
      .then((result) => {
        if (isStale) return;
        setRental(result);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      });

    return () => {
      isStale = true;
    };
  }, [id, reloadKey]);

  if (error || !rental) {
    const isMissing = error?.status === 404;
    return (
      <div className="flex min-h-screen flex-col">
        <PageHeader
          title={isMissing ? "Pesanan Tidak Ditemukan" : `Pesanan #${id}`}
          description={
            isMissing ? `Pesanan #${id} tidak ada atau bukan milik Anda.` : undefined
          }
          actions={
            <Button href="/rentals/request" variant="outline" className="border-ink">
              ← Kembali ke Pengajuan
            </Button>
          }
        />
        {!isMissing && (
          <main className="page-container flex-1 py-8">
            {error ? (
              <RentalError
                error={error}
                redirect={`/rentals/${id}`}
                onRetry={reload}
              />
            ) : (
              <RentalLoading />
            )}
          </main>
        )}
      </div>
    );
  }

  const isRenter = rental.viewerRole === "RENTER";
  const isWaitingPayment = rental.status === "DISETUJUI_MENUNGGU_BAYAR";
  const isStopped = rental.status === "DITOLAK" || rental.cancelledBy !== null;
  const { contact } = rental;
  const counterpart = contact && (isRenter ? contact.owner : contact.renter);

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title={rental.itemName}
        description={`Pesanan #${rental.id} • Diajukan ${formatDateTime(rental.createdAt)}`}
        actions={
          <>
            <Button href={isRenter ? "/rentals/request" : "/owner/requests"} variant="outline">
              <ArrowLeft className="size-3.5" />
              <span>{isRenter ? "Pengajuan Saya" : "Permohonan Masuk"}</span>
            </Button>
            {rental.status === "SELESAI" && (
              <Button href={`/reviews?rental=${rental.id}`}>
                <Star className="size-3.5" />
                <span>Beri Ulasan</span>
              </Button>
            )}
            {isCancellable(rental) && (
              <Button href={`/rentals/cancellation?rental=${rental.id}`} variant="outline">
                Batalkan Pesanan
              </Button>
            )}
            {isRenter && isWaitingPayment && (
              <Button href={`/payments?rental=${rental.id}`}>
                <CreditCard className="size-3.5" />
                <span>Bayar Rekber</span>
              </Button>
            )}
          </>
        }
      />

      <main className="page-container flex-1 space-y-6 py-8 sm:py-10">
        <Stepper
          steps={ORDER_STEPS}
          currentIndex={getStepIndex(rental)}
          status={isStopped || rental.status === "SENGKETA" || rental.status === "LAPORAN_NO_SHOW" ? "dispute" : "normal"}
          className="sm:grid-cols-3"
        />

        {rental.status === "LAPORAN_NO_SHOW" && (
          <NoShowPanel rental={rental} onChanged={reload} />
        )}

        <CodProposalPanel rental={rental} onChanged={reload} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Rincian Sewa */}
          <Card className="p-6 space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-muted pb-4">
              <span className="font-mono text-xs font-bold text-ink">
                #{rental.id}
              </span>
              <RentalStatusBadge rental={rental} />
            </div>

            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-ink-subtle">Jadwal Sewa</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">
                  {rental.startDate} s/d {rental.endDate} ({rental.totalDays} hari)
                </dd>
              </div>
              <div>
                <dt className="text-ink-subtle">Titik &amp; Jam COD</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {rental.codLocation} ({formatDateTime(rental.codAt)})
                </dd>
              </div>
              <div>
                <dt className="text-ink-subtle">Biaya Sewa</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">
                  {formatRupiah(rental.rentalCost)}
                </dd>
              </div>
              <div>
                <dt className="text-ink-subtle">{rental.depositAmount > 0 ? "Deposit" : "Tanpa Deposit"}</dt>
                <dd className="mt-0.5 font-mono font-semibold text-ink">
                  {rental.depositAmount > 0
                    ? formatRupiah(rental.depositAmount)
                    : `Denda maks ${formatRupiah(rental.fineLimit)}`}
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-surface-muted bg-surface-subtle p-3.5 text-xs text-ink-muted">
              <strong className="text-ink">Catatan keperluan:</strong>{" "}
              &ldquo;{rental.purposeNote}&rdquo;
            </div>

            {rental.status !== "LAPORAN_NO_SHOW" && <RentalOutcome rental={rental} />}

            {isWaitingPayment && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4 text-xs text-warning-ink">
                <span>
                  {isRenter
                    ? "Jadwal disetujui. Lunasi rekber untuk membuka kontak COD."
                    : "Menunggu pembayaran penyewa. Kontak COD terbuka setelah lunas."}
                </span>
                {isRenter && (
                  <Button href={`/payments?rental=${rental.id}`} size="xs">
                    <span>Halaman Pembayaran</span>
                    <ArrowRight className="size-3" />
                  </Button>
                )}
              </div>
            )}
          </Card>

          {/* Panel Kontak WhatsApp & COD */}
          <Card
            className={`p-6 space-y-4 lg:col-span-5 ${
              contact ? "border-forest/35" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">
                Kontak &amp; Titik COD
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  contact
                    ? "bg-forest-subtle text-forest"
                    : "bg-surface-muted text-ink-muted"
                }`}
              >
                {contact ? (
                  <>
                    <Unlock className="size-3" />
                    <span>Terbuka</span>
                  </>
                ) : (
                  <>
                    <Lock className="size-3" />
                    <span>Terkunci</span>
                  </>
                )}
              </span>
            </div>

            <div className="rounded-xl border border-surface-muted bg-surface-subtle p-3.5 text-xs">
              <div className="flex items-center gap-1.5 text-ink">
                <MapPin className="size-3.5 shrink-0 text-accent" />
                <strong>{rental.codLocation}</strong>
              </div>
              <p className="mt-1 font-mono text-ink-muted">
                {formatDateTime(rental.codAt)}
              </p>
            </div>

            {rental.canChangeCod &&
              (isProposing ? (
                <CodProposalForm
                  rental={rental}
                  onDone={(isSent) => {
                    if (isSent) setIsProposing(false);
                    reload();
                  }}
                  onCancel={() => setIsProposing(false)}
                />
              ) : (
                <Button variant="outline" className="w-full" onClick={() => setIsProposing(true)}>
                  <MapPin className="size-3.5" />
                  <span>Ubah Titik COD</span>
                </Button>
              ))}

            {contact && counterpart ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-1">
                  {[
                    { label: "Pemilik Alat", person: contact.owner },
                    { label: "Penyewa", person: contact.renter },
                  ].map(({ label, person }) => (
                    <div
                      key={label}
                      className="rounded-xl border border-forest/20 bg-forest-subtle/50 p-3.5"
                    >
                      <span className="block text-xs text-ink-muted">{label}</span>
                      <strong className="mt-0.5 block text-ink">{person.name}</strong>
                      <span className="block break-all text-xs text-ink-muted">{person.email}</span>
                      <span className="mt-1 block font-mono font-bold text-forest">
                        {person.phone ?? "Nomor belum diisi"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <a
                    href={
                      counterpart.phone
                        ? `https://wa.me/${whatsAppNumber(counterpart.phone)}`
                        : `mailto:${counterpart.email}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-forest px-4 text-xs font-semibold text-white transition hover:bg-forest-hover"
                  >
                    <MessageSquare className="size-3.5" />
                    <span>
                      Hubungi {counterpart.name} via {counterpart.phone ? "WhatsApp" : "Email"}
                    </span>
                  </a>
                  {HAS_HANDOVER.includes(rental.status) && (
                    <Button href="/handover" variant="outline" className="w-full border-ink">
                      <span>Buka Serah Terima →</span>
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-hairline bg-canvas/60 p-5 text-center text-xs leading-relaxed text-ink-muted">
                {isStopped
                  ? "Pesanan sudah berakhir, jadi kontak COD tidak ditampilkan."
                  : "Kontak kedua pihak terbuka otomatis setelah pembayaran rekber lunas."}
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
