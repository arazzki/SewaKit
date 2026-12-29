"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  MapPin,
  ShieldCheck,
  UserCheck,
  Wallet,
  Calendar,
  AlertTriangle,
  Info,
  PackageOpen,
} from "lucide-react";
import {
  DEMO_TODAY,
  DUMMY_HANDOVERS,
  formatDate,
  getLateDays,
  type ChecklistRecord,
  type HandoverRental,
} from "@/data/dummyHandovers";
import { ApiError, getToken, toApiError } from "@/lib/api";
import {
  handoverApi,
  listHandovers,
  todayKey,
  type ChecklistSubmission,
} from "@/lib/handover";
import { formatRupiah } from "@/lib/format";
import { useRentalSession } from "@/context/RentalSessionContext";
import BrandLogo from "@/components/BrandLogo";
import Stepper, { type StepItem } from "@/components/ui/stepper";
import { StatusBadge } from "./Badges";
import {
  ActiveRentalPanel,
  ClosedPanel,
  PickupPanel,
  ReturnReviewPanel,
  type HandoverActions,
  type Role,
} from "./StagePanels";

/**
 * "api"  : data serah terima milik pengguna yang login, dari GET /api/handovers.
 * "demo" : data contoh (dummyHandovers) saat belum login atau backend mati,
 *          supaya alurnya tetap bisa dicoba. Perubahan hanya tersimpan di browser.
 */
type Source =
  | { kind: "loading" }
  | { kind: "api" }
  | {
      kind: "demo";
      reason: "guest" | "unauthorized" | "offline" | "error";
      message?: string;
    };

const DEMO_REASON_TEXT: Record<
  "guest" | "unauthorized" | "offline" | "error",
  string
> = {
  guest: "Anda belum masuk.",
  unauthorized:
    "Sesi login sudah berakhir atau akun demo tidak terhubung ke server.",
  offline: "Server tidak bisa dihubungi.",
  error: "Data serah terima belum bisa dimuat.",
};

function toRecord(
  submission: ChecklistSubmission,
  filledBy: ChecklistRecord["filledBy"],
): ChecklistRecord {
  return {
    filledBy,
    entries: submission.entries,
    generalNote: submission.generalNote,
    photos: submission.photos.map((photo) => ({ name: photo.name })),
  };
}

const PROTOCOL_STEPS: readonly StepItem[] = [
  {
    key: "SIAP_COD",
    code: "Tahap 1",
    label: "Ambil Barang COD",
    description: "Cek fisik & konfirmasi kode",
  },
  {
    key: "DISEWA",
    code: "Tahap 2",
    label: "Masa Pemakaian",
    description: "Uang disimpan di rekber",
  },
  {
    key: "MENUNGGU_KONFIRMASI_PENGEMBALIAN",
    code: "Tahap 3",
    label: "Cek Pengembalian",
    description: "Cocokkan kondisi awal & akhir",
  },
  {
    key: "SELESAI",
    code: "Tahap 4",
    label: "Selesai & Dana Cair",
    description: "Uang dibagi ke kedua pihak",
  },
];

function resolveStepIndex(rental: HandoverRental): number {
  if (rental.status === "SENGKETA" || rental.status === "SELESAI") return 3;
  const idx = PROTOCOL_STEPS.findIndex((s) => s.key === rental.status);
  return idx >= 0 ? idx : 0;
}

export default function HandoverView() {
  const { session, isHydrating } = useRentalSession();
  const [source, setSource] = useState<Source>({ kind: "loading" });
  const [rentals, setRentals] = useState<HandoverRental[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [simulatedRole, setSimulatedRole] = useState<Role>("PENYEWA");
  const [realToday, setRealToday] = useState<string | null>(null);

  const isDemo = source.kind === "demo";
  const today = isDemo ? DEMO_TODAY : (realToday ?? DEMO_TODAY);

  const switchToDemo = useCallback(
    (
      reason: "guest" | "unauthorized" | "offline" | "error",
      message?: string,
    ) => {
      setSource({ kind: "demo", reason, message });
      setRentals(DUMMY_HANDOVERS);
      setSelectedId((current) => current || DUMMY_HANDOVERS[0]?.id || "");
    },
    [],
  );

  // Muat ulang setiap kali status login berubah (masuk/keluar).
  useEffect(() => {
    if (isHydrating) return;
    if (!getToken()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- token hanya bisa dibaca di browser
      switchToDemo("guest");
      return;
    }
    let cancelled = false;
    setRealToday(todayKey());
    listHandovers()
      .then((list) => {
        if (cancelled) return;
        setSource({ kind: "api" });
        setRentals(list);
        setSelectedId((current) =>
          list.some((r) => r.id === current) ? current : (list[0]?.id ?? ""),
        );
      })
      .catch((error) => {
        if (cancelled) return;
        const apiError = toApiError(error);
        if (apiError.status === 401) switchToDemo("unauthorized");
        else if (apiError.status === 0) switchToDemo("offline");
        else switchToDemo("error", apiError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [isHydrating, session.id, switchToDemo]);

  const selected = rentals.find((rental) => rental.id === selectedId);
  const role: Role = isDemo ? simulatedRole : (selected?.myRole ?? "PENYEWA");

  function replaceRental(
    id: string,
    next: HandoverRental | ((current: HandoverRental) => HandoverRental),
  ) {
    setRentals((current) =>
      current.map((rental) =>
        rental.id === id
          ? typeof next === "function"
            ? next(rental)
            : next
          : rental,
      ),
    );
  }

  /** Aksi ke API untuk data asli; simulasi lokal untuk data contoh. */
  function actionsFor(rental: HandoverRental): HandoverActions {
    const handoverId = rental.handoverId;
    if (!isDemo && handoverId !== undefined) {
      const call = async (
        request: Promise<HandoverRental>,
        message: string,
      ) => {
        replaceRental(rental.id, await request);
        toast.success(message);
      };
      return {
        submitPickupChecklist: (submission) =>
          call(
            handoverApi.submitPickupChecklist(handoverId, submission),
            "Checklist tersimpan. Tunjukkan kode ke pemilik.",
          ),
        confirmPickup: (code) =>
          call(
            handoverApi.confirmPickup(handoverId, code),
            "Serah terima berhasil. Masa sewa dimulai.",
          ),
        submitReturnChecklist: (submission) =>
          call(
            handoverApi.submitReturnChecklist(handoverId, submission),
            "Hasil pengecekan dikirim ke penyewa.",
          ),
        claimReturn: () =>
          call(handoverApi.claimReturn(handoverId), "Pengembalian dicatat. Pemilik sudah dikabari."),
        denyReturn: () =>
          call(handoverApi.denyReturn(handoverId), "Tercatat belum diterima. Penyewa sudah dikabari."),
        confirmReturn: () =>
          call(handoverApi.confirmReturn(handoverId), "Sewa selesai."),
        dispute: (reason) =>
          call(
            handoverApi.dispute(handoverId, reason),
            "Keberatan dikirim ke admin.",
          ),
      };
    }

    const update = async (changes: Partial<HandoverRental>) => {
      replaceRental(rental.id, (current) => ({ ...current, ...changes }));
    };
    return {
      submitPickupChecklist: (submission) =>
        update({ pickupChecklist: toRecord(submission, "PENYEWA") }),
      confirmPickup: async (code) => {
        if (code !== rental.handoverCode) {
          throw new ApiError(
            "Kode tidak cocok. Periksa kembali kode di layar penyewa.",
            422,
          );
        }
        await update({ status: "DISEWA" });
      },
      submitReturnChecklist: (submission) =>
        update({
          status: "MENUNGGU_KONFIRMASI_PENGEMBALIAN",
          returnChecklist: toRecord(submission, "PEMILIK"),
          returnLateDays: getLateDays(rental.endDate, today),
        }),
      claimReturn: () =>
        update({
          hasActiveReturnClaim: true,
          returnClaimedAt: `${today}T12:00:00+07:00`,
        }),
      denyReturn: () => update({ hasActiveReturnClaim: false }),
      confirmReturn: () => update({ status: "SELESAI" }),
      dispute: (reason) =>
        update({ status: "SENGKETA", disputeReason: reason }),
    };
  }

  if (source.kind === "loading") {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true">
        <div className="h-80 animate-pulse rounded-2xl border border-hairline bg-surface lg:col-span-4" />
        <div className="h-[32rem] animate-pulse rounded-2xl border border-hairline bg-surface lg:col-span-8" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {isDemo && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-warning-border bg-warning-subtle px-4 py-3.5 text-xs text-warning-ink sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong>Mode simulasi.</strong>{" "}
              {source.message ?? DEMO_REASON_TEXT[source.reason]} Yang tampil
              adalah data contoh (tanggal simulasi {formatDate(DEMO_TODAY)}) dan
              perubahan hanya tersimpan di browser ini.
            </span>
          </p>
          {source.reason !== "offline" && (
            <Link
              href="/login?redirect=/handover"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-canvas transition hover:bg-ink-muted"
            >
              Masuk untuk data asli
            </Link>
          )}
        </div>
      )}

      {!isDemo && rentals.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-dashed p-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-muted">
            <PackageOpen className="size-5" />
          </div>
          <p className="text-sm font-bold text-ink">Belum ada serah terima</p>
          <p className="mt-1 text-xs text-ink-muted">
            Serah terima muncul otomatis setelah sewa disetujui dan dibayar.
          </p>
          <Link
            href="/catalog"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-medium text-canvas transition hover:bg-ink-muted"
          >
            Cari alat untuk disewa
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Sidebar: Role Simulator & Active Handover Queue (4 Columns) */}
          <aside className="space-y-4 lg:col-span-4">
            {/* Role Simulator Switch (hanya mode simulasi; di data asli peran ditentukan server) */}
            {isDemo && (
              <div className="rounded-2xl border border-hairline bg-surface p-4">
                <span className="block text-xs font-semibold text-ink-subtle">
                  MODE PERSPEKTIF SIMULASI
                </span>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1">
                  {(["PENYEWA", "PEMILIK"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSimulatedRole(option)}
                      aria-pressed={role === option}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                        role === option
                          ? "bg-ink text-canvas shadow-2xs"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {option === "PENYEWA" ? (
                        <UserCheck className="size-3.5" />
                      ) : (
                        <Wallet className="size-3.5" />
                      )}
                      <span>
                        {option === "PENYEWA" ? "Penyewa" : "Pemilik Alat"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active COD Transactions Queue */}
            <div className="space-y-2.5">
              <div className="px-1 text-xs font-semibold text-ink-muted">
                Daftar Transaksi COD ({rentals.length})
              </div>
              {rentals.map((rental) => {
                const late =
                  rental.status === "DISEWA" &&
                  getLateDays(rental.endDate, today) > 0;
                const isSelected = rental.id === selectedId;
                return (
                  <button
                    key={rental.id}
                    type="button"
                    onClick={() => setSelectedId(rental.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? "border-ink bg-surface ring-2 ring-ink/10"
                        : "border-hairline bg-surface/85 hover:border-ink hover:bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink">
                        {rental.id}
                      </span>
                      <StatusBadge status={rental.status} />
                    </div>
                    {!isDemo && rental.myRole && (
                      <span className="mt-1.5 inline-block text-xs text-ink-muted">
                        Anda sebagai{" "}
                        {rental.myRole === "PENYEWA" ? "penyewa" : "pemilik"}
                      </span>
                    )}
                    <p className="mt-2 line-clamp-1 text-sm font-bold text-ink">
                      {rental.itemName}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 font-mono text-xs text-ink-muted">
                      <span>
                        {formatDate(rental.startDate)} -{" "}
                        {formatDate(rental.endDate)}
                      </span>
                      {late && (
                        <span className="inline-flex items-center gap-1 font-semibold text-danger">
                          <AlertTriangle className="size-3" />
                          Terlambat
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Main Sheet: Official COD Inspection Protocol (8 Columns) */}
          {selected ? (
            <section className="overflow-hidden rounded-2xl border border-hairline bg-surface lg:col-span-8">
              {/* Official Protocol Header with Standardized BrandLogo */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-surface-muted bg-surface-subtle px-6 py-4">
                <BrandLogo
                  size="sm"
                  theme="light"
                  showTagline={false}
                  href={null}
                />
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 font-mono text-xs font-bold text-ink">
                    {selected.id}
                  </span>
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              <div className="space-y-6 p-6">
                {/* Equipment Title & Campus COD Meeting Point Card */}
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-ink">
                    {selected.itemName}
                  </h2>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-surface-muted bg-surface-subtle p-3">
                      <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-ink-subtle">
                        <MapPin className="size-3 text-accent" />
                        Titik COD
                      </span>
                      <p className="mt-1 text-xs font-bold text-ink">
                        {selected.codLocation}
                      </p>
                      {selected.codTime && (
                        <p className="font-mono text-xs text-ink-muted">
                          Jadwal: {selected.codTime}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-surface-muted bg-surface-subtle p-3">
                      <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-ink-subtle">
                        <Calendar className="size-3 text-ink" />
                        Penyewa dan Pemilik
                      </span>
                      <p className="mt-1 text-xs text-ink">
                        Penyewa: <strong>{selected.renterName}</strong>
                      </p>
                      <p className="text-xs text-ink-muted">
                        Pemilik: <strong>{selected.ownerName}</strong>
                      </p>
                    </div>

                    <div className="rounded-xl border border-forest/20 bg-forest-subtle/50 p-3">
                      <span className="flex items-center gap-1.5 font-mono text-xs uppercase text-forest">
                        <ShieldCheck className="size-3" />
                        {selected.depositAmount > 0 ? "Deposit" : "Tanpa Deposit"}
                      </span>
                      <p className="mt-1 font-mono text-sm font-bold text-forest">
                        {selected.depositAmount > 0 ? formatRupiah(selected.depositAmount) : "Denda ditagih terpisah"}
                      </p>
                      <p className="font-mono text-xs text-forest/80">
                        {formatDate(selected.startDate)} -{" "}
                        {formatDate(selected.endDate)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Interactive 4-Step COD Protocol Timeline */}
                <Stepper
                  steps={PROTOCOL_STEPS}
                  currentIndex={resolveStepIndex(selected)}
                  status={
                    selected.status === "SELESAI"
                      ? "completed"
                      : selected.status === "SENGKETA"
                        ? "dispute"
                        : "normal"
                  }
                />

                <div className="border-t border-surface-muted pt-5">
                  {selected.status === "SIAP_COD" && (
                    <PickupPanel
                      key={`${selected.id}-${role}`}
                      rental={selected}
                      role={role}
                      today={today}
                      actions={actionsFor(selected)}
                    />
                  )}
                  {selected.status === "DISEWA" && (
                    <ActiveRentalPanel
                      key={`${selected.id}-${role}`}
                      rental={selected}
                      role={role}
                      today={today}
                      actions={actionsFor(selected)}
                    />
                  )}
                  {selected.status === "MENUNGGU_KONFIRMASI_PENGEMBALIAN" && (
                    <ReturnReviewPanel
                      key={`${selected.id}-${role}`}
                      rental={selected}
                      role={role}
                      today={today}
                      actions={actionsFor(selected)}
                    />
                  )}
                  {(selected.status === "SELESAI" ||
                    selected.status === "SENGKETA") && (
                    <ClosedPanel rental={selected} />
                  )}
                </div>
              </div>
            </section>
          ) : (
            <p className="text-sm text-ink-muted lg:col-span-8">
              Belum ada sewa yang perlu diserahterimakan.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
