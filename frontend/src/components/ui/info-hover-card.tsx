"use client";
/**
 * Hover Card Simple Info Tooltip (Dotmira catalog)
 * Author: CodedThemes (cThemes Design LLP)
 * Source: UIAble
 * License: MIT
 * Credits: UIAble © 2026 CodedThemes, MIT License (free components only)
 * Retrieved: 2026-10-27. Dotmira added this header; adapted as standalone accessible InfoHoverCard for SewaKit.
 * Database: Dotmira Catalog © IP A. O. Ivanenko
 * Ref: dm-f4704ada1caf90ca
 * License text:
 * MIT License
 *
 * Copyright (c) 2026 CodedThemes
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import * as React from "react";
import Link from "next/link";
import { Info, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InfoHoverCardProps {
  label: string;
  title: string;
  description: string;
  footer?: string;
  href?: string;
  hrefLabel?: string;
  align?: "left" | "center" | "right";
  className?: string;
}

export function InfoHoverCard({
  label,
  title,
  description,
  footer,
  href,
  hrefLabel = "Pelajari →",
  align = "left",
  className,
}: InfoHoverCardProps) {
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = React.useRef<HTMLSpanElement>(null);
  const tooltipId = React.useId();

  const clearTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const handleOpen = () => {
    clearTimer();
    setOpen(true);
  };

  const handleDelayedClose = () => {
    clearTimer();
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  React.useEffect(() => () => clearTimer(), []);

  const alignClasses =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span
      ref={wrapperRef}
      onMouseEnter={handleOpen}
      onMouseLeave={handleDelayedClose}
      className={cn("relative inline-flex items-center", className)}
    >
      <button
        type="button"
        aria-label={`Informasi tentang ${label}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={handleOpen}
        onBlur={handleDelayedClose}
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex size-4.5 cursor-pointer items-center justify-center rounded-full border border-ink/10 bg-white/65 text-ink-subtle backdrop-blur-sm transition-colors hover:border-accent/30 hover:bg-accent-subtle hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none"
      >
        <Info className="size-3 transition-transform duration-200 group-hover:scale-110" />
      </button>

      {open && (
        <div
          id={tooltipId}
          role="tooltip"
          onMouseEnter={handleOpen}
          onMouseLeave={handleDelayedClose}
          className={cn(
            "glass-popover absolute bottom-full z-40 mb-2 w-64 rounded-xl border p-3.5 text-left",
            alignClasses,
          )}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-ink">
            <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-accent">
              <Sparkles className="size-3" />
            </span>
            <span>{title}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            {description}
          </p>
          {(footer || href) && (
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-surface-muted pt-2 text-[11px] text-ink-subtle">
              <span>{footer}</span>
              {href && (
                <Link
                  href={href}
                  className="shrink-0 font-semibold text-accent-ink hover:underline"
                >
                  {hrefLabel}
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </span>
  );
}

export default InfoHoverCard;
