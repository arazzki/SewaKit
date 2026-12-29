"use client";

import { useState } from "react";
import Input from "@/components/ui/input";
import { COD_LABELS } from "@/lib/cod";
import { cx } from "@/utils/cx";

const OTHER = "__lainnya";

/** Pilihan titik COD, dengan "Tempat lain" untuk menulis tempat sendiri. */
export default function CodLocationField({
  id,
  label,
  value,
  onChange,
  suggested,
  labelClassName,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Tempat di luar daftar yang tetap bisa dipilih, misalnya titik COD barangnya. */
  suggested?: string;
  labelClassName?: string;
}) {
  const [wantsOther, setWantsOther] = useState(false);
  const options = [...new Set([...(suggested ? [suggested] : []), ...COD_LABELS])];
  const isOther = wantsOther || !options.includes(value);

  return (
    <div>
      <label htmlFor={id} className={cx("mb-1.5 block text-xs font-medium text-ink", labelClassName)}>
        {label}
      </label>
      <select
        id={id}
        value={isOther ? OTHER : value}
        onChange={(e) => {
          const picked = e.target.value;
          setWantsOther(picked === OTHER);
          onChange(picked === OTHER ? "" : picked);
        }}
        className="h-10 w-full rounded-xl border border-hairline bg-surface-subtle px-3.5 text-sm text-ink focus:border-ink focus:bg-surface focus:outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        <option value={OTHER}>Tempat lain...</option>
      </select>
      {isOther && (
        <div className="mt-2">
          <Input
            type="text"
            required
            minLength={5}
            maxLength={150}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Tulis tempat COD"
            aria-describedby={`${id}-hint`}
            placeholder="Contoh: Kantin Asrama Putri"
            className="bg-surface-subtle focus:bg-surface"
          />
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-muted">
            Pilih tempat yang terang dan ramai, utamakan area kampus. Jangan tulis alamat lengkap atau nomor HP.
          </p>
        </div>
      )}
    </div>
  );
}
