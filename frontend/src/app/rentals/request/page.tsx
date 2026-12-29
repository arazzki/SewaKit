"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Calendar,
  ShieldCheck,
  ArrowRight,
  MapPin,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import CampusVerification from "@/components/CampusVerification";
import CodLocationField from "@/components/rentals/CodLocationField";
import { RentalEmpty, RentalError, RentalLoading } from "@/components/rentals/RentalNotice";
import RentalOutcome from "@/components/rentals/RentalOutcome";
import RentalStatusBadge from "@/components/rentals/RentalStatusBadge";
import { useRentals } from "@/components/rentals/useRentals";
import { toApiError, type ApiError } from "@/lib/api";
import { useRentalSession } from "@/context/RentalSessionContext";
import { fetchMyFines } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import {
  createRental,
  fetchBookedSlots,
  fetchRentableItems,
  formatDateTime,
  jakartaDate,
  MAX_RENTAL_DAYS,
  type BookedSlot,
  type RentableItem,
} from "@/lib/rentals";

const slotLabel = (slot: BookedSlot) =>
  slot.status === "hold" ? "ditahan sementara" : "sudah disewa";

function BookingForm({
  items,
  requestedSlug,
  onCreated,
}: {
  items: RentableItem[];
  requestedSlug: string | null;
  onCreated: () => void;
}) {
  const requestedItem = items.find((item) => item.id === requestedSlug);
  const [selectedItemId, setSelectedItemId] = useState<string>(
    () => (requestedItem ?? items[0]).id,
  );
  const [startDate, setStartDate] = useState<string>(() => jakartaDate(1));
  const [endDate, setEndDate] = useState<string>(() => jakartaDate(1));
  // Null selama penyewa belum memilih sendiri: ikut titik COD barangnya.
  const [chosenCod, setChosenCod] = useState<string | null>(null);
  const [codTime, setCodTime] = useState<string>("13:00");
  const [purposeNote, setPurposeNote] = useState<string>("");
  // Berisi barang dan batas yang dicentang, jadi persetujuannya hilang kalau salah satunya berubah.
  const [agreedTo, setAgreedTo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{
    type: "error" | "success";
    message: string;
    createdId?: number;
  } | null>(() =>
    requestedSlug && !requestedItem
      ? { type: "error", message: "Alat yang Anda pilih tidak tersedia lagi. Silakan pilih alat lain." }
      : null,
  );

  // itemId ikut disimpan supaya jadwal barang sebelumnya tidak tampil untuk barang yang baru dipilih.
  const [schedule, setSchedule] = useState<{
    itemId: string;
    slots: BookedSlot[];
    error: string | null;
  } | null>(null);
  const [scheduleKey, setScheduleKey] = useState(0);

  useEffect(() => {
    let isStale = false;

    fetchBookedSlots(selectedItemId)
      .then((slots) => {
        if (!isStale) setSchedule({ itemId: selectedItemId, slots, error: null });
      })
      .catch((e: unknown) => {
        if (!isStale) {
          setSchedule({ itemId: selectedItemId, slots: [], error: toApiError(e).message });
        }
      });

    return () => {
      isStale = true;
    };
  }, [selectedItemId, scheduleKey]);

  const selectedItem =
    items.find((item) => item.id === selectedItemId) ?? items[0];
  const codLocation = chosenCod ?? selectedItem.codLocation;
  const isOutOfStock = selectedItem.unitsAvailable < 1;
  const currentSchedule = schedule?.itemId === selectedItemId ? schedule : null;

  const totalDays = (() => {
    if (!startDate || !endDate) return 0;
    const diff =
      Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
    return diff > 0 ? diff : 0;
  })();

  const isTooLong = totalDays > MAX_RENTAL_DAYS;
  const rentalCost = totalDays * selectedItem.pricePerDay;
  const totalPayable = rentalCost + selectedItem.deposit;
  const fineLimit = selectedItem.deposit === 0 ? selectedItem.itemValue : null;
  const agreementKey = `${selectedItem.id}:${fineLimit}`;
  const needsAgreement = Boolean(fineLimit) && agreedTo !== agreementKey;

  const conflictingSlot =
    totalDays > 0
      ? currentSchedule?.slots.find(
          (slot) => startDate <= slot.endDate && endDate >= slot.startDate,
        )
      : undefined;

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormFeedback(null);

    if (!purposeNote.trim()) {
      setFormFeedback({
        type: "error",
        message: "Mohon isi catatan keperluan pemakaian alat terlebih dahulu.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createRental({
        item: selectedItem.id,
        start_date: startDate,
        end_date: endDate,
        cod_time: codTime,
        cod_location: codLocation,
        purpose_note: purposeNote,
        agreed_fine_limit: fineLimit,
      });
      setPurposeNote("");
      setFormFeedback({
        type: "success",
        message: `Pengajuan #${created.id} berhasil dikirim! Jadwal ditahan sampai ${formatDateTime(created.holdExpiresAt)} sambil menunggu persetujuan pemilik alat.`,
        createdId: created.id,
      });
      onCreated();
    } catch (err) {
      const error = toApiError(err);
      setFormFeedback({ type: "error", message: error.message });
    } finally {
      setIsSubmitting(false);
      // Juga setelah gagal: jadwalnya mungkin baru saja diambil orang lain.
      setScheduleKey((key) => key + 1);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <Card className="p-6 lg:col-span-8">
        <div className="mb-5 border-b border-surface-muted pb-4">
          <h2 className="text-base font-bold text-ink">
            Formulir Pengajuan Sewa
          </h2>
        </div>

        {formFeedback && (
          <div
            role={formFeedback.type === "error" ? "alert" : "status"}
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs font-medium ${
              formFeedback.type === "error"
                ? "border-accent/30 bg-accent-subtle text-accent-ink"
                : "border-forest/25 bg-forest-subtle text-forest"
            }`}
          >
            <span className="flex items-start gap-2.5">
              {formFeedback.type === "error" ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              )}
              <span>{formFeedback.message}</span>
            </span>
            {formFeedback.createdId && (
              <Button
                href={`/rentals/${formFeedback.createdId}`}
                size="xs"
              >
                <span>Lihat Pesanan</span>
                <ArrowRight className="size-3" />
              </Button>
            )}
          </div>
        )}

        <form onSubmit={handleCreateRequest} className="space-y-5">
          <div>
            <label htmlFor="item" className="mb-1.5 block text-xs font-medium text-ink">
              Pilih Alat
            </label>
            <select
              id="item"
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                setFormFeedback(null);
              }}
              className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-2.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.sku}] {item.name} - {formatRupiah(item.pricePerDay)}/hari
                  {item.unitsAvailable < 1 && " (stok habis)"}
                </option>
              ))}
            </select>
          </div>

          {/* Tanggal Terpakai */}
          <div className="rounded-xl border border-hairline bg-surface-subtle p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Calendar className="size-3.5 text-accent" />
                <span>Tanggal yang Sudah Terisi:</span>
              </span>
            </div>

            {!currentSchedule ? (
              <p className="text-xs text-ink-subtle">Memuat jadwal...</p>
            ) : currentSchedule.error ? (
              <p className="text-xs text-accent-ink">
                Jadwal tidak bisa dimuat. {currentSchedule.error}
              </p>
            ) : currentSchedule.slots.length === 0 ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-forest">
                <CheckCircle2 className="size-3.5" />
                <span>Belum ada tanggal yang terisi.</span>
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-ink-muted">
                {currentSchedule.slots.map((slot) => (
                  <li key={slot.startDate} className="flex flex-wrap items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                      {slot.startDate} s/d {slot.endDate}
                    </span>
                    <span className="text-ink-subtle">- {slotLabel(slot)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="start-date" className="mb-1.5 block text-xs font-medium text-ink">
                Tanggal Mulai Sewa
              </label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setFormFeedback(null);
                }}
                className="bg-surface-subtle font-mono focus:bg-surface"
              />
            </div>
            <div>
              <label htmlFor="end-date" className="mb-1.5 block text-xs font-medium text-ink">
                Tanggal Pengembalian
              </label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setFormFeedback(null);
                }}
                className="bg-surface-subtle font-mono focus:bg-surface"
              />
            </div>
          </div>

          {isTooLong && (
            <p role="alert" className="rounded-xl border border-accent/30 bg-accent-subtle p-3.5 text-xs font-medium text-accent-ink">
              Lama sewa maksimal {MAX_RENTAL_DAYS} hari. Pilih tanggal pengembalian yang lebih awal.
            </p>
          )}

          {conflictingSlot && (
            <div className="flex items-start gap-2.5 rounded-xl border border-accent/30 bg-accent-subtle p-3.5 text-xs font-medium text-accent-ink">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" />
              <span>
                Tanggal bentrok dengan jadwal{" "}
                <span className="font-mono font-semibold underline">
                  {conflictingSlot.startDate} s/d {conflictingSlot.endDate}
                </span>{" "}
                ({slotLabel(conflictingSlot)}). Silakan pilih tanggal lain.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <CodLocationField
                id="cod-location"
                label="Lokasi Ketemuan COD"
                value={codLocation}
                onChange={setChosenCod}
                suggested={selectedItem.codLocation}
              />
            </div>
            <div>
              <label htmlFor="cod-time" className="mb-1.5 block text-xs font-medium text-ink">
                Jam Ketemuan
              </label>
              <Input
                id="cod-time"
                type="time"
                value={codTime}
                onChange={(e) => setCodTime(e.target.value)}
                className="bg-surface-subtle font-mono focus:bg-surface"
              />
            </div>
          </div>

          <div>
            <label htmlFor="purpose" className="mb-1.5 block text-xs font-medium text-ink">
              Keperluan Pemakaian
            </label>
            <textarea
              id="purpose"
              rows={3}
              value={purposeNote}
              onChange={(e) => setPurposeNote(e.target.value)}
              placeholder="Contoh: Untuk praktikum Sistem Mikrokontroler modul 4 di Lab TULT Lt. 9..."
              className="w-full rounded-xl border border-hairline bg-surface-subtle px-4 py-3 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
            />
          </div>

          {fineLimit ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4 text-xs leading-relaxed text-ink">
              <input
                type="checkbox"
                required
                checked={!needsAgreement}
                onChange={(e) => setAgreedTo(e.target.checked ? agreementKey : null)}
                className="mt-0.5 size-4 shrink-0 accent-ink"
              />
              <span>
                Kalau barang telat, rusak, atau hilang, saya membayar dendanya, maksimal{" "}
                <strong>{formatRupiah(fineLimit)}</strong> sesuai nilai barang.
              </span>
            </label>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting || needsAgreement || isOutOfStock || Boolean(conflictingSlot) || totalDays <= 0 || isTooLong}
            className="h-auto min-h-11 w-full text-xs font-semibold"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 shrink-0 animate-spin" />
            ) : (
              <Clock className="size-4 shrink-0" />
            )}
            <span>
              {isOutOfStock ? "Stok Alat Sedang Habis" : "Kirim Pengajuan & Tahan Jadwal 24 Jam"}
            </span>
          </Button>
        </form>
      </Card>

      {/* Ringkasan Biaya */}
      <div className="lg:col-span-4">
        <Card className="sticky top-24 p-6">
          <div className="flex items-center justify-between">
            <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs font-semibold text-ink-muted">
              {selectedItem.sku}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest">
              <ShieldCheck className="size-3.5" />
              Jaminan Rekber
            </span>
          </div>

          <h3 className="mt-3 text-base font-bold text-ink">
            {selectedItem.name}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            Pemilik: <strong className="text-ink">{selectedItem.ownerName}</strong>
            {selectedItem.ownerProdi && ` • ${selectedItem.ownerProdi}`} • {selectedItem.unitsAvailable} unit
          </p>

          <dl className="my-5 space-y-2.5 border-y border-surface-muted py-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Durasi sewa</dt>
              <dd className="font-mono font-semibold text-ink">
                {totalDays > 0 ? `${totalDays} hari` : "-"}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">
                Sewa ({totalDays} × {formatRupiah(selectedItem.pricePerDay)})
              </dt>
              <dd className="font-mono font-semibold text-ink">
                {formatRupiah(rentalCost)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Deposit</dt>
              <dd className="font-mono font-semibold text-ink">
                {formatRupiah(selectedItem.deposit)}
              </dd>
            </div>
            {fineLimit ? (
              <div className="flex justify-between">
                <dt className="text-ink-muted">Batas denda (nilai barang)</dt>
                <dd className="font-mono font-semibold text-ink">{formatRupiah(fineLimit)}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-bold text-ink">
              Total dibayar setelah disetujui
            </span>
            <span className="font-mono text-lg font-bold text-accent-ink">
              {formatRupiah(totalDays > 0 ? totalPayable : 0)}
            </span>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-hairline bg-surface-subtle p-3.5 text-xs leading-relaxed text-ink-muted">
            <Lock className="mt-0.5 size-4 shrink-0 text-ink" />
            <span>
              Tagihan rekber (batas <strong className="text-ink">2 jam</strong>) baru dibuka setelah pemilik menyetujui jadwal.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}

function RenterBookingContent() {
  const requestedSlug = useSearchParams().get("item");
  // Barang yang dipilih tamu ikut dibawa supaya tidak hilang setelah masuk.
  const loginRedirect = requestedSlug
    ? `/rentals/request?item=${encodeURIComponent(requestedSlug)}`
    : "/rentals/request";
  const [items, setItems] = useState<RentableItem[] | null>(null);
  const [itemsError, setItemsError] = useState<ApiError | null>(null);
  const [itemsKey, setItemsKey] = useState(0);

  const myRentals = useRentals("RENTER");
  const { session, isHydrating } = useRentalSession();
  const isMember = !isHydrating && session.role !== "guest";
  const [hasUnpaidFine, setHasUnpaidFine] = useState(false);

  useEffect(() => {
    if (!isMember) return;
    let isStale = false;
    fetchMyFines()
      .then((bills) => {
        if (!isStale) setHasUnpaidFine(bills.length > 0);
      })
      // Hanya pemberitahuan lebih awal; server tetap memeriksanya saat pengajuan dikirim.
      .catch(() => {});
    return () => {
      isStale = true;
    };
  }, [isMember]);

  useEffect(() => {
    let isStale = false;

    fetchRentableItems()
      .then((result) => {
        if (isStale) return;
        setItems(result);
        setItemsError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setItemsError(toApiError(e));
      });

    return () => {
      isStale = true;
    };
  }, [itemsKey]);

  return (
    <main className="page-container flex-1 space-y-10 py-8">
      {isMember && !session.campusEmail ? (
        <CampusVerification />
      ) : hasUnpaidFine ? (
        <Card className="space-y-3 border-danger-border p-6 text-xs">
          <h2 className="text-base font-bold text-ink">Lunasi denda dulu</h2>
          <p className="text-ink">Anda masih punya tagihan denda, jadi belum bisa mengajukan sewa baru.</p>
          <Button href="/disputes">Lihat Tagihan</Button>
        </Card>
      ) : itemsError ? (
        <RentalError
          error={itemsError}
          redirect={loginRedirect}
          onRetry={() => setItemsKey((key) => key + 1)}
        />
      ) : !items ? (
        <RentalLoading />
      ) : items.length === 0 ? (
        <RentalEmpty title="Belum ada alat yang disewakan">
          Alat yang bisa disewa akan muncul di sini.
        </RentalEmpty>
      ) : (
        <BookingForm
          key={requestedSlug}
          items={items}
          requestedSlug={requestedSlug}
          onCreated={myRentals.refresh}
        />
      )}

      {/* Daftar Pengajuan Milik Penyewa Sendiri (Tanpa Tombol Pemilik!) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-3">
          <h2 className="text-lg font-bold text-ink">Pengajuan Sewa Saya</h2>
          {!myRentals.isLoading && !myRentals.error && (
            <Badge variant="neutral">{myRentals.total} Pesanan</Badge>
          )}
        </div>

        {myRentals.isLoading && <RentalLoading />}

        {myRentals.error && (
          <RentalError
            error={myRentals.error}
            redirect={loginRedirect}
            onRetry={myRentals.refresh}
          />
        )}

        {!myRentals.isLoading && !myRentals.error && myRentals.rentals.length === 0 && (
          <RentalEmpty title="Belum ada pengajuan sewa">
            Pengajuan yang Anda kirim akan muncul di sini.
          </RentalEmpty>
        )}

        {!myRentals.error && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {myRentals.rentals.map((rental) => (
              <Card key={rental.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-hairline bg-canvas px-2 py-0.5 font-mono text-xs font-bold text-ink">
                      #{rental.id}
                    </span>
                    <RentalStatusBadge rental={rental} />
                  </div>

                  <h3 className="text-sm font-bold text-ink">{rental.itemName}</h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    Pemilik: <strong className="text-ink">{rental.ownerName}</strong> •{" "}
                    <span className="font-mono">
                      {rental.startDate} s/d {rental.endDate} ({rental.totalDays} hari)
                    </span>
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-subtle">
                    <MapPin className="size-3.5 text-accent" />
                    <span>
                      {rental.codLocation} ({formatDateTime(rental.codAt)})
                    </span>
                  </p>

                  {rental.codProposal?.by === "OWNER" && (
                    <p className="mt-2 rounded-xl border border-warning-border bg-warning-subtle p-3 text-xs font-medium text-warning-ink">
                      Pemilik mengusulkan titik COD lain. Buka detail pesanan untuk menjawab.
                    </p>
                  )}

                  <RentalOutcome rental={rental} />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-muted pt-3.5">
                  <span className="font-mono text-xs font-bold text-ink">
                    Total {formatRupiah(rental.rentalCost + rental.depositAmount)}
                  </span>

                  <div className="flex items-center gap-2">
                    {rental.status === "DISETUJUI_MENUNGGU_BAYAR" && (
                      <Button href={`/payments?rental=${rental.id}`} size="xs">
                        <span>Bayar Rekber</span>
                        <ArrowRight className="size-3" />
                      </Button>
                    )}
                    <Button
                      href={`/rentals/${rental.id}`}
                      variant={rental.status === "SIAP_COD" ? "default" : "outline"}
                      size="xs"
                    >
                      <span>
                        {rental.status === "SIAP_COD" ? "Kontak COD" : "Detail Pesanan"}
                      </span>
                      <ArrowRight className="size-3" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {myRentals.hasMore && (
          <div className="flex justify-center">
            <Button
              onClick={myRentals.loadMore}
              disabled={myRentals.isLoadingMore}
              variant="outline"
              size="sm"
            >
              Muat Lebih Banyak
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}

export default function RentalRequestPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title="Ajukan Sewa"
        actions={
          <>
            <Button href="/rentals/cancellation" variant="outline">
              Pembatalan
            </Button>
            <Button href="/catalog" variant="outline" className="border-ink">
              ← Katalog Alat
            </Button>
          </>
        }
      />

      <Suspense
        fallback={
          <div className="page-container flex-1 py-12 text-xs text-ink-subtle">
            Memuat formulir pengajuan sewa...
          </div>
        }
      >
        <RenterBookingContent />
      </Suspense>
    </div>
  );
}
