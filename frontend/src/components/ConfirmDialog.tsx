"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Button, { type ButtonVariant } from "@/components/ui/button";

export interface ConfirmOptions {
  title: string;
  /** Akibat tindakannya, termasuk nominal kalau menyangkut uang. */
  description: ReactNode;
  /** Sebutkan tindakannya, misalnya "Ya, keluar". */
  confirmLabel: string;
  cancelLabel?: string;
  variant?: Extract<ButtonVariant, "forest" | "danger-solid" | "default">;
}

interface Request extends ConfirmOptions {
  resolve: (isConfirmed: boolean) => void;
}

/** Klik kedua dari klik ganda tidak boleh ikut menekan tombol di dialog yang baru muncul. */
const DOUBLE_CLICK_MS = 300;

let show: ((request: Request) => void) | null = null;

/**
 * Tanya pengguna sebelum tindakan yang tidak bisa dibatalkan:
 * `if (!(await confirmAction({ ... }))) return;`
 */
export const confirmAction = (options: ConfirmOptions) =>
  new Promise<boolean>((resolve) => {
    if (show) show({ ...options, resolve });
    else resolve(false);
  });

/** Dipasang sekali di layout. Esc, klik di luar, dan tombol kembali browser berarti batal. */
export default function ConfirmDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openedAt = useRef(0);
  const [request, setRequest] = useState<Request | null>(null);

  useEffect(() => {
    show = setRequest;
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!request || !dialog) return;

    dialog.showModal();
    openedAt.current = performance.now();

    const cancel = () => dialog.close();
    window.addEventListener("popstate", cancel);
    return () => window.removeEventListener("popstate", cancel);
  }, [request]);

  const finish = (isConfirmed: boolean) => {
    dialogRef.current?.close();
    request?.resolve(isConfirmed);
    setRequest(null);
  };

  const handleClick = (e: MouseEvent, isConfirmed: boolean) => {
    if (performance.now() - openedAt.current >= DOUBLE_CLICK_MS) finish(isConfirmed);
    e.stopPropagation();
  };

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
      // Kabar "close" bisa datang setelah pertanyaan berikutnya terbuka; yang itu tidak boleh ikut batal.
      onClose={(e) => {
        if (!e.currentTarget.open) finish(false);
      }}
      onClick={(e) => handleClick(e, false)}
      className="glass-popover m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain rounded-2xl p-0 text-ink backdrop:bg-ink/40"
    >
      {request && (
        // Klik di dalam kotak bukan klik di luar.
        <div className="space-y-5 p-6" onClick={(e) => e.stopPropagation()}>
          <div className="space-y-2">
            <h2 id="confirm-title" className="text-base font-bold text-ink">
              {request.title}
            </h2>
            <div id="confirm-description" className="space-y-2 break-words text-sm text-ink-muted">
              {request.description}
            </div>
          </div>
          {/* "Batal" lebih dulu, supaya fokus awal ada di pilihan yang aman. */}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="outline" onClick={(e) => handleClick(e, false)} className="flex-1 sm:flex-none">
              {request.cancelLabel ?? "Batal"}
            </Button>
            <Button
              variant={request.variant ?? "default"}
              onClick={(e) => handleClick(e, true)}
              className="flex-1 whitespace-nowrap sm:flex-none"
            >
              {request.confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
