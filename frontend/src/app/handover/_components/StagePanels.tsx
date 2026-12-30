"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Copy,
  Check,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Star,
  Wallet,
  Scale,
  Loader2,
  X,
} from "lucide-react";
import {
  formatDate,
  getLateDays,
  type HandoverRental,
} from "@/data/dummyHandovers";
import { confirmAction, type ConfirmOptions } from "@/components/ConfirmDialog";
import { returnOutcome } from "@/lib/fines";
import { formatRupiah } from "@/lib/format";
import { toApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/rentals";
import type { ChecklistSubmission } from "@/lib/handover";
import ChecklistComparison, { countWorsened } from "./ChecklistComparison";
import ChecklistForm from "./ChecklistForm";
import ChecklistPhotos from "./ChecklistPhotos";
import Button from "@/components/ui/button";

export type Role = "PENYEWA" | "PEMILIK";

/**
 * Aksi tiap langkah. HandoverView mengisinya dengan panggilan API, atau
 * dengan simulasi lokal saat memakai data contoh. Error yang dilempar
 * ditampilkan di panel.
 */
export type HandoverActions = {
  submitPickupChecklist: (submission: ChecklistSubmission) => Promise<void>;
  confirmPickup: (code: string) => Promise<void>;
  submitReturnChecklist: (submission: ChecklistSubmission) => Promise<void>;
  claimReturn: () => Promise<void>;
  denyReturn: () => Promise<void>;
  confirmReturn: () => Promise<void>;
  dispute: (reason: string) => Promise<void>;
};

type PanelProps = {
  rental: HandoverRental;
  role: Role;
  /** Tanggal hari ini (YYYY-MM-DD) untuk menghitung keterlambatan. */
  today: string;
  actions: HandoverActions;
};

function Photos({ rental }: { rental: HandoverRental }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <ChecklistPhotos
        label="Foto saat diambil"
        checklist={rental.pickupChecklist}
        handoverId={rental.handoverId}
      />
      <ChecklistPhotos
        label="Foto saat dikembalikan"
        checklist={rental.returnChecklist}
        handoverId={rental.handoverId}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold tracking-tight text-ink sm:text-base">
        {title}
      </h3>
      {children}
    </section>
  );
}

function InfoBox({
  tone = "slate",
  icon,
  children,
}: {
  tone?: "slate" | "amber" | "emerald" | "rose";
  icon?: ReactNode;
  children: ReactNode;
}) {
  const tones = {
    slate: "border-hairline bg-canvas text-ink-muted",
    amber: "border-warning-border bg-warning-subtle text-warning-ink",
    emerald: "border-forest/25 bg-forest-subtle text-forest",
    rose: "border-danger-border bg-danger-subtle text-danger",
  };
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border p-4 text-xs leading-relaxed sm:text-sm ${tones[tone]}`}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div>{children}</div>
    </div>
  );
}

/* ---------- Tahap 1: serah terima saat pengambilan (status SIAP_COD) ---------- */

export function PickupPanel({ rental, role, actions }: PanelProps) {
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState("");
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const code = rental.handoverCode ?? "";
  const formattedOtp = code ? `${code.slice(0, 3)} ${code.slice(3)}` : "------";

  if (role === "PENYEWA") {
    if (!rental.pickupChecklist) {
      return (
        <Section title="1. Cek kondisi barang">
          <ChecklistForm
            components={rental.components}
            filledBy="PENYEWA"
            submitLabel="Simpan & Tampilkan Kode"
            confirmation={{
              title: "Simpan kondisi barang?",
              description:
                "Catatan dan foto ini jadi bukti kondisi awal barang dan tidak bisa diubah lagi. Kerusakan yang tidak dicatat bisa dianggap terjadi selama Anda sewa.",
              confirmLabel: "Ya, simpan",
            }}
            onSubmit={actions.submitPickupChecklist}
          />
        </Section>
      );
    }
    return (
      <Section title="2. Tunjukkan kode ke pemilik">
        <div className="bg-tech-grid rounded-2xl border border-hairline bg-surface-subtle p-6 text-center">
          <div className="flex items-center justify-center gap-3">
            <span className="rounded-xl border border-ink bg-surface px-5 py-3 font-mono text-3xl font-black tracking-[0.25em] text-ink sm:text-4xl">
              {formattedOtp}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(code);
                setCopiedOtp(true);
                setTimeout(() => setCopiedOtp(false), 2000);
              }}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-hairline bg-surface text-ink transition hover:border-ink"
              title="Salin kode"
            >
              {copiedOtp ? (
                <Check className="size-4 text-forest" />
              ) : (
                <Copy className="size-4" />
              )}
            </button>
          </div>

          <p className="mx-auto mt-3 max-w-md text-xs text-ink-muted">
            Berikan ke <strong>{rental.ownerName}</strong> setelah barang Anda
            terima.
          </p>
        </div>

        <ChecklistComparison
          components={rental.components}
          pickup={rental.pickupChecklist}
        />
        <Photos rental={rental} />
      </Section>
    );
  }

  // Sudut pandang Pemilik
  if (!rental.pickupChecklist) {
    return (
      <Section title="Menunggu penyewa mengecek barang">
        <InfoBox icon={<Clock className="size-4 text-ink-muted" />}>
          Serahkan barang ke <strong>{rental.renterName}</strong>. Kode muncul di
          layar penyewa setelah dicek.
        </InfoBox>
        <div className="rounded-xl border border-hairline bg-surface-subtle p-4">
          <span className="block text-xs font-semibold text-ink-subtle">
            DAFTAR KOMPONEN WAJIB DISERAHKAN ({rental.components.length} ITEM)
          </span>
          <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs font-medium text-ink sm:grid-cols-2">
            {rental.components.map((component, idx) => (
              <li
                key={component.id}
                className="flex items-center gap-2 rounded-lg border border-surface-muted bg-surface px-3 py-2"
              >
                <span className="font-mono text-xs text-ink-subtle">
                  0{idx + 1}
                </span>
                <span>{component.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    );
  }

  async function confirmCode() {
    if (!/^\d{6}$/.test(codeInput)) {
      setCodeError("Kode wajib terdiri dari 6 digit angka.");
      return;
    }
    setConfirming(true);
    try {
      await actions.confirmPickup(codeInput);
    } catch (error) {
      setCodeError(toApiError(error).message);
    } finally {
      setConfirming(false);
    }
  }

  return (
    <Section title="Masukkan kode dari penyewa">
      <p className="text-xs text-ink-muted">
        Hasil pengecekan penyewa:
      </p>
      <ChecklistComparison
        components={rental.components}
        pickup={rental.pickupChecklist}
      />
      {rental.pickupChecklist.generalNote && (
        <InfoBox>Catatan Penyewa: {rental.pickupChecklist.generalNote}</InfoBox>
      )}
      <Photos rental={rental} />
      <div className="rounded-2xl border border-hairline bg-surface-subtle p-4 sm:p-5">
        <label
          htmlFor="handover-code"
          className="block text-xs font-bold uppercase tracking-wider text-ink"
        >
          Kode 6 digit
        </label>
        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
          <input
            id="handover-code"
            inputMode="numeric"
            maxLength={6}
            value={codeInput}
            onChange={(event) => {
              setCodeInput(event.target.value.replace(/\D/g, ""));
              setCodeError("");
            }}
            placeholder="000000"
            className="h-11 w-44 rounded-xl border border-hairline bg-surface px-4 font-mono text-lg font-bold tracking-[0.25em] text-ink focus:border-ink focus:outline-none"
          />
          <Button
            onClick={confirmCode}
            disabled={confirming}
            className="h-auto min-h-11 whitespace-normal px-5 font-semibold"
          >
            {confirming && <Loader2 className="size-3.5 shrink-0 animate-spin" />}
            Verifikasi &amp; Mulai Masa Sewa
          </Button>
          {/* Hanya di mode simulasi: di data asli, kode tidak pernah dikirim ke pemilik. */}
          {code && (
            <button
              type="button"
              onClick={() => {
                setCodeInput(code);
                setCodeError("");
              }}
              className="h-11 rounded-xl border border-hairline bg-surface px-3.5 font-mono text-xs font-medium text-ink-muted transition hover:border-ink hover:text-ink"
            >
              Isi kode demo ({code})
            </button>
          )}
        </div>
        {codeError && (
          <p role="alert" className="mt-2 text-xs font-semibold text-danger">
            {codeError}
          </p>
        )}
      </div>
    </Section>
  );
}

/* ---------- Tahap 2: masa sewa dan pengembalian (status DISEWA) ---------- */

/** Tombol satu langkah yang bertanya dulu, lalu menampilkan galat di bawahnya. */
function StepButton({
  action,
  confirmation,
  variant,
  children,
}: {
  action: () => Promise<void>;
  confirmation: ConfirmOptions;
  variant: "forest" | "danger";
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!(await confirmAction(confirmation))) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        variant={variant}
        onClick={() => void run()}
        disabled={busy}
        className="h-auto min-h-11 whitespace-normal font-semibold"
      >
        {busy && <Loader2 className="size-3.5 shrink-0 animate-spin" />}
        {children}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Catatan pengembalian dari penyewa, yang menghentikan hitungan denda telat. */
function ReturnClaim({ rental, role, actions }: Omit<PanelProps, "today">) {
  if (rental.hasActiveReturnClaim) {
    const claimedAt = rental.returnClaimedAt ? formatDateTime(rental.returnClaimedAt) : "";
    return (
      <div className="space-y-3">
        <InfoBox tone="amber" icon={<Clock className="size-4" />}>
          {role === "PEMILIK" ? (
            <>
              <strong>{rental.renterName}</strong> mencatat barang sudah kembali {claimedAt}. Isi hasil
              pengecekan dalam 72 jam, atau sewa selesai tanpa denda kerusakan.
            </>
          ) : (
            <>
              Anda mencatat barang sudah kembali {claimedAt}. Kalau pemilik diam selama 72 jam, sewa
              selesai otomatis.
            </>
          )}
        </InfoBox>
        {role === "PEMILIK" && (
          <StepButton
            variant="danger"
            action={actions.denyReturn}
            confirmation={{
              title: "Barang belum Anda terima?",
              description: `${rental.renterName} akan dikabari, dan denda telat kembali dihitung. Penyewa bisa meminta Admin memeriksa.`,
              confirmLabel: "Ya, belum terima",
              variant: "danger-solid",
            }}
          >
            <X className="size-3.5 shrink-0" />
            Barang Belum Saya Terima
          </StepButton>
        )}
      </div>
    );
  }

  if (role === "PEMILIK") return null;
  return (
    <div className="space-y-3">
      {rental.returnClaimDeniedAt && (
        <InfoBox tone="rose" icon={<AlertTriangle className="size-4 text-danger" />}>
          Pemilik menyatakan barang belum diterima ({formatDateTime(rental.returnClaimDeniedAt)}).
        </InfoBox>
      )}
      <InfoBox icon={<Clock className="size-4 text-ink-muted" />}>
        Kembalikan unit ke <strong>{rental.ownerName}</strong> di <strong>{rental.codLocation}</strong>,
        lalu catat di sini supaya denda telat berhenti dihitung.
      </InfoBox>
      <StepButton
        variant="forest"
        action={actions.claimReturn}
        confirmation={{
          title: "Barang sudah dikembalikan?",
          description: `Catat hanya kalau barang sudah diterima ${rental.ownerName}. Catatan ini tidak bisa Anda batalkan, dan pemilik bisa menyangkalnya.`,
          confirmLabel: "Ya, sudah",
          variant: "forest",
        }}
      >
        <Check className="size-3.5 shrink-0" />
        Barang Sudah Saya Kembalikan
      </StepButton>
      {rental.returnClaimDeniedAt && <AdminHelp action={actions.dispute} />}
    </div>
  );
}

/** Penyewa sudah mengembalikan barang, tetapi pemilik menyangkalnya. */
function AdminHelp({ action }: { action: HandoverActions["dispute"] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  if (!isOpen) {
    return (
      <Button
        variant="danger"
        onClick={() => setIsOpen(true)}
        className="h-auto min-h-11 whitespace-normal font-semibold"
      >
        <Scale className="size-3.5 shrink-0" />
        Minta Bantuan Admin
      </Button>
    );
  }

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setIsSending(true);
        setError("");
        try {
          await action(reason.trim());
        } catch (e) {
          setError(toApiError(e).message);
          setIsSending(false);
        }
      }}
      className="space-y-3 rounded-xl border border-hairline bg-surface-subtle p-3.5 text-xs"
    >
      <label htmlFor="admin-help" className="block font-semibold text-ink">
        Ceritakan kapan, di mana, dan ke siapa barangnya dikembalikan (minimal 10 karakter)
      </label>
      <textarea
        id="admin-help"
        rows={3}
        required
        minLength={10}
        maxLength={1000}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
      />
      <p className="text-ink-muted">
        Admin yang memutuskan dendanya. Sampai ada keputusan, uangnya ditahan dan sewa ini tidak bisa
        diubah lagi.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger-solid" disabled={isSending}>
          {isSending ? "Mengirim..." : "Kirim ke Admin"}
        </Button>
        <Button variant="outline" disabled={isSending} onClick={() => setIsOpen(false)}>
          Batal
        </Button>
      </div>
    </form>
  );
}

export function ActiveRentalPanel({
  rental,
  role,
  today,
  actions,
}: PanelProps) {
  const lateDays = getLateDays(rental.endDate, today);

  return (
    <div className="space-y-6">
      {rental.hasActiveReturnClaim ? null : lateDays > 0 ? (
        <InfoBox
          tone="rose"
          icon={<AlertTriangle className="size-4 text-danger" />}
        >
          Terlambat <strong>{lateDays} hari</strong> (jatuh tempo{" "}
          {formatDate(rental.endDate)}).
        </InfoBox>
      ) : (
        <InfoBox
          tone="emerald"
          icon={<CheckCircle2 className="size-4 text-forest" />}
        >
          Masa sewa aktif. Batas pengembalian:{" "}
          <strong>{formatDate(rental.endDate)}</strong>.
        </InfoBox>
      )}

      <ReturnClaim rental={rental} role={role} actions={actions} />

      {role === "PEMILIK" && (
        <Section title="Cek barang yang kembali">
          <ChecklistForm
            components={rental.components}
            filledBy="PEMILIK"
            submitLabel="Kirim Hasil ke Penyewa"
            confirmation={{
              title: "Kirim hasil pengecekan?",
              description:
                "Denda dihitung dari tanggal kembali dan kondisi yang Anda pilih. Hasil ini tidak bisa diubah lagi setelah dikirim.",
              confirmLabel: "Ya, kirim",
            }}
            onSubmit={actions.submitReturnChecklist}
          />
        </Section>
      )}

      <Section title="Kondisi saat diambil">
        <ChecklistComparison
          components={rental.components}
          pickup={rental.pickupChecklist}
        />
        <Photos rental={rental} />
      </Section>
    </div>
  );
}

/* ---------- Tahap 3: konfirmasi hasil pemeriksaan pengembalian ---------- */

function ReturnSummary({ rental }: { rental: HandoverRental }) {
  const worsened = countWorsened(
    rental.pickupChecklist,
    rental.returnChecklist,
  );
  const lateDays = rental.returnLateDays ?? 0;
  const fine = rental.fineAmount;
  const hasDeposit = rental.depositAmount > 0;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5">
        <p className="text-xs font-semibold text-ink-subtle">
          Status Ketepatan Waktu
        </p>
        <p
          className={`mt-1 font-mono text-base font-bold ${
            lateDays > 0 ? "text-danger" : "text-forest"
          }`}
        >
          {lateDays > 0 ? `Terlambat ${lateDays} Hari` : "Tepat Waktu"}
        </p>
      </div>
      <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5">
        <p className="text-xs font-semibold text-ink-subtle">
          Selisih Kondisi Fisik
        </p>
        <p
          className={`mt-1 font-mono text-base font-bold ${
            !rental.returnChecklist ? "text-ink" : worsened > 0 ? "text-danger" : "text-forest"
          }`}
        >
          {!rental.returnChecklist
            ? "Belum dicek pemilik"
            : worsened > 0
              ? `${worsened} Komponen Berubah`
              : "0 Selisih (Aman)"}
        </p>
      </div>
      <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5">
        <p className="text-xs font-semibold text-ink-subtle">
          {!hasDeposit ? "Denda Ditagihkan ke Penyewa" : fine == null ? "Deposit" : "Deposit Kembali ke Penyewa"}
        </p>
        <p className="mt-1 font-mono text-base font-bold text-ink">
          {formatRupiah(hasDeposit ? Math.max(0, rental.depositAmount - (fine ?? 0)) : (fine ?? 0))}
        </p>
        {hasDeposit && fine != null && fine > 0 && (
          <p className="mt-1 text-xs font-semibold text-danger">
            Dipotong denda {formatRupiah(fine)}
          </p>
        )}
      </div>
    </div>
  );
}

export function ReturnReviewPanel({ rental, role, actions }: PanelProps) {
  const [objecting, setObjecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  async function run(
    action: () => Promise<void>,
    onError: (message: string) => void,
  ) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      onError(toApiError(error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmResult() {
    const isConfirmed = await confirmAction({
      title: "Setujui hasil pengembalian?",
      description: `${returnOutcome(rental.depositAmount, rental.fineAmount ?? 0)} Setelah ini sewa selesai dan Anda tidak bisa mengajukan keberatan.`,
      confirmLabel: "Ya, setuju",
      variant: "forest",
    });
    if (!isConfirmed) return;
    await run(actions.confirmReturn, setActionError);
  }

  function submitObjection() {
    if (reason.trim().length < 10) {
      setReasonError("Jelaskan kronologi keberatan minimal 10 karakter.");
      return;
    }
    void run(() => actions.dispute(reason.trim()), setReasonError);
  }

  return (
    <div className="space-y-6">
      <ReturnSummary rental={rental} />
      {rental.confirmDeadlineAt && (
        <InfoBox tone="amber" icon={<Clock className="size-4" />}>
          Batas tanggapan penyewa: <strong>{formatDateTime(rental.confirmDeadlineAt)}</strong>. Lewat dari
          itu, hasil ini dianggap disetujui.
        </InfoBox>
      )}

      <Section title="Perbandingan kondisi">
        <ChecklistComparison
          components={rental.components}
          pickup={rental.pickupChecklist}
          returned={rental.returnChecklist}
        />
        {rental.returnChecklist?.generalNote && (
          <InfoBox>
            Catatan Pemilik: {rental.returnChecklist.generalNote}
          </InfoBox>
        )}
        <Photos rental={rental} />
      </Section>

      {role === "PEMILIK" ? (
        <InfoBox tone="amber" icon={<Clock className="size-4" />}>
          Menunggu konfirmasi persetujuan hasil pemeriksaan dari{" "}
          <strong>{rental.renterName}</strong>.
        </InfoBox>
      ) : objecting ? (
        <Section title="Ajukan keberatan">
          <textarea
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setReasonError("");
            }}
            rows={3}
            placeholder="Contoh: Probe oscilloscope dikembalikan lengkap 4 unit sesuai dokumentasi foto di meja lobi TULT."
            className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-ink focus:outline-none"
          />
          {reasonError && (
            <p role="alert" className="text-xs font-semibold text-danger">
              {reasonError}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              variant="danger-solid"
              onClick={submitObjection}
              disabled={busy}
              className="h-auto min-h-11 whitespace-normal font-semibold"
            >
              {busy && <Loader2 className="size-3.5 shrink-0 animate-spin" />}
              Kirim Keberatan ke Admin
            </Button>
            <Button
              variant="outline"
              onClick={() => setObjecting(false)}
              disabled={busy}
              className="h-auto min-h-11 whitespace-normal"
            >
              Batal
            </Button>
          </div>
        </Section>
      ) : (
        <div className="space-y-2">
          {rental.depositAmount === 0 && (rental.fineAmount ?? 0) > 0 && (
            <p className="text-xs font-semibold text-danger">
              Kalau setuju, denda {formatRupiah(rental.fineAmount ?? 0)} ditagihkan ke Anda dan harus dibayar
              sebelum menyewa lagi.
            </p>
          )}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="forest"
              onClick={() => void confirmResult()}
              disabled={busy}
              className="h-auto min-h-11 flex-1 whitespace-normal font-semibold"
            >
              {busy ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin" />
              ) : (
                <Check className="size-3.5 shrink-0" />
              )}
              Setujui Pemeriksaan &amp; Selesaikan Sewa
            </Button>
            <Button
              variant="danger"
              onClick={() => setObjecting(true)}
              disabled={busy}
              className="h-auto min-h-11 flex-1 whitespace-normal font-semibold"
            >
              <X className="size-3.5 shrink-0" />
              Ajukan Keberatan
            </Button>
          </div>
          {actionError && (
            <p role="alert" className="text-xs font-semibold text-danger">
              {actionError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Tahap akhir: selesai atau sengketa ---------- */

export function ClosedPanel({ rental }: { rental: HandoverRental }) {
  return (
    <div className="space-y-6">
      {rental.status === "SENGKETA" ? (
        <div className="space-y-3">
          <InfoBox
            tone="rose"
            icon={<AlertTriangle className="size-4 text-danger" />}
          >
            <strong>Sedang diperiksa admin.</strong> Alasan: &ldquo;
            {rental.disputeReason}&rdquo;.
          </InfoBox>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/disputes"
              className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-danger-hover"
            >
              <Scale className="size-3.5" />
              <span>Buka Ruang Mediasi &amp; Sengketa →</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <InfoBox
            tone="emerald"
            icon={<CheckCircle2 className="size-4 text-forest" />}
          >
            Serah terima selesai. Uang sewa masuk ke saldo pemilik
            {rental.depositAmount > 0 && ", dan sisa deposit kembali ke penyewa"}.
          </InfoBox>
          {rental.fineBill?.status === "UNPAID" && (
            <InfoBox tone="amber" icon={<AlertTriangle className="size-4" />}>
              Denda {formatRupiah(rental.fineBill.amount)} belum dibayar penyewa.
            </InfoBox>
          )}
          <div className="flex flex-wrap gap-2.5">
            {rental.fineBill?.status === "UNPAID" && rental.myRole === "PENYEWA" && (
              <Button href="/disputes" className="h-auto min-h-10">
                Bayar Denda →
              </Button>
            )}
            <Link
              href={rental.rentalId ? `/reviews?rental=${rental.rentalId}` : "/reviews"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-canvas transition hover:bg-ink-muted"
            >
              <Star className="size-3.5" />
              <span>Beri Rating &amp; Ulasan Transaksi →</span>
            </Link>
            <Link
              href="/owner/wallet"
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-surface-muted"
            >
              <Wallet className="size-3.5" />
              <span>Lihat Pencairan Dompet Pemilik →</span>
            </Link>
          </div>
        </div>
      )}
      <ReturnSummary rental={rental} />
      <ChecklistComparison
        components={rental.components}
        pickup={rental.pickupChecklist}
        returned={rental.returnChecklist}
      />
      <Photos rental={rental} />
    </div>
  );
}
