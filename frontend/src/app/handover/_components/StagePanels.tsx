"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Copy,
  Check,
  KeyRound,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Star,
  Wallet,
  Scale,
  Loader2,
} from "lucide-react";
import {
  formatDate,
  getLateDays,
  type HandoverRental,
} from "@/data/dummyHandovers";
import { formatRupiah } from "@/lib/format";
import { toApiError } from "@/lib/api";
import type { ChecklistSubmission } from "@/lib/handover";
import ChecklistComparison, { countWorsened } from "./ChecklistComparison";
import ChecklistForm from "./ChecklistForm";
import ChecklistPhotos from "./ChecklistPhotos";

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
        <Section title="Langkah 1 - Inspeksi Fisik Komponen Saat Pengambilan COD">
          <InfoBox icon={<ShieldCheck className="size-4 text-ink" />}>
            Periksa setiap komponen di titik COD lalu isi checklist kondisi
            awal.
          </InfoBox>
          <ChecklistForm
            components={rental.components}
            filledBy="PENYEWA"
            submitLabel="Simpan Checklist Awal & Terbitkan Token OTP 6-Digit"
            onSubmit={actions.submitPickupChecklist}
          />
        </Section>
      );
    }
    return (
      <Section title="Langkah 2 - Tunjukkan Token OTP 6-Digit kepada Pemilik Alat">
        <div className="bg-tech-grid rounded-2xl border border-hairline bg-surface-subtle p-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-accent/25 bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent-ink">
            <KeyRound className="size-3" />
            TOKEN VERIFIKASI SERAH TERIMA
          </div>

          <div className="mt-4 flex items-center justify-center gap-3">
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
              title="Salin kode OTP"
            >
              {copiedOtp ? (
                <Check className="size-4 text-forest" />
              ) : (
                <Copy className="size-4" />
              )}
            </button>
          </div>

          <p className="mx-auto mt-3 max-w-md text-xs text-ink-muted">
            Berikan kode 6 digit ini ke <strong>{rental.ownerName}</strong>{" "}
            setelah unit diterima.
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
      <Section title="Menunggu Penyewa Menyelesaikan Inspeksi Awal">
        <InfoBox icon={<Clock className="size-4 text-ink-muted" />}>
          Serahkan unit ke <strong>{rental.renterName}</strong> untuk diperiksa
          agar Token OTP terbit.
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
      setCodeError("Kode OTP wajib terdiri dari 6 digit angka.");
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
    <Section title="Verifikasi Token OTP 6-Digit dari Penyewa">
      <p className="text-xs text-ink-muted">
        Hasil checklist awal yang dicatat oleh Penyewa:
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
          Masukkan Token OTP Serah Terima (6 Digit)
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
          <button
            type="button"
            onClick={confirmCode}
            disabled={confirming}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 text-xs font-semibold text-canvas transition hover:bg-accent disabled:cursor-wait disabled:opacity-70"
          >
            {confirming && <Loader2 className="size-3.5 animate-spin" />}
            Verifikasi &amp; Mulai Masa Sewa
          </button>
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
              Isi OTP Demo ({code})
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

export function ActiveRentalPanel({
  rental,
  role,
  today,
  actions,
}: PanelProps) {
  const lateDays = getLateDays(rental.endDate, today);

  return (
    <div className="space-y-6">
      {lateDays > 0 ? (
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

      {role === "PEMILIK" ? (
        <Section title="Inspeksi Pengembalian Alat oleh Pemilik">
          <ChecklistForm
            components={rental.components}
            filledBy="PEMILIK"
            submitLabel="Kirim Hasil Audit Pengembalian ke Penyewa"
            onSubmit={actions.submitReturnChecklist}
          />
        </Section>
      ) : (
        <InfoBox icon={<Clock className="size-4 text-ink-muted" />}>
          Kembalikan unit ke <strong>{rental.ownerName}</strong> di{" "}
          <strong>{rental.codLocation}</strong>.
        </InfoBox>
      )}

      <Section title="Rekaman Kondisi Awal Saat Pengambilan">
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
            worsened > 0 ? "text-danger" : "text-forest"
          }`}
        >
          {worsened > 0 ? `${worsened} Komponen Berubah` : "0 Selisih (Aman)"}
        </p>
      </div>
      <div className="rounded-xl border border-hairline bg-surface-subtle p-3.5">
        <p className="text-xs font-semibold text-ink-subtle">
          {fine == null ? "Deposit" : "Deposit Kembali ke Penyewa"}
        </p>
        <p className="mt-1 font-mono text-base font-bold text-ink">
          {formatRupiah(rental.depositAmount - (fine ?? 0))}
        </p>
        {fine != null && fine > 0 && (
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

      <Section title="Komparasi Kondisi Awal vs Pengembalian">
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
        <Section title="Formulir Keberatan ke Moderator Admin">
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
            <button
              type="button"
              onClick={submitObjection}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-danger-hover disabled:cursor-wait disabled:opacity-70"
            >
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              Eskalasi Sengketa ke Admin
            </button>
            <button
              type="button"
              onClick={() => setObjecting(false)}
              className="rounded-xl border border-hairline bg-surface px-4 py-2.5 text-xs font-medium text-ink-muted hover:bg-canvas"
            >
              Batal
            </button>
          </div>
        </Section>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => void run(actions.confirmReturn, setActionError)}
              disabled={busy}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3 text-xs font-semibold text-canvas transition hover:bg-forest disabled:cursor-wait disabled:opacity-70"
            >
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              Setujui Pemeriksaan &amp; Selesaikan Sewa
            </button>
            <button
              type="button"
              onClick={() => setObjecting(true)}
              className="flex-1 rounded-xl border border-danger-border bg-danger-subtle px-4 py-3 text-xs font-semibold text-danger transition hover:bg-danger hover:text-white"
            >
              Ajukan Sengketa Pemeriksaan
            </button>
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
            <strong>Mediasi Admin Aktif.</strong> Keberatan: &ldquo;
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
            Serah terima selesai. Dana sewa &amp; deposit telah diproses
            otomatis oleh Escrow.
          </InfoBox>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/reviews"
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-canvas transition hover:bg-accent"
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
