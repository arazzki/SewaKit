"use client";
/**
 * Expandable Card (Dotmira catalog)
 * Author: Prestige UI (Aryan Vora)
 * Source: Prestige UI
 * License: MIT
 * Credits: Prestige UI — Copyright (c) 2026 Prestige UI, MIT License
 * Retrieved: 2026-11-18. Dotmira added this header; adapted for SewaKit light editorial theme.
 * Database: Dotmira Catalog © IP A. O. Ivanenko
 * Ref: dm-f4704ada1caf90ca
 * License text:
 * MIT License
 *
 * Copyright (c) 2026 Prestige UI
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
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useDragControls,
  type PanInfo,
} from "motion/react";
import { ArrowUpRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ExpandableCardSection {
  title: string;
  body?: string;
  items?: string[];
}

export interface ExpandableCardProps {
  icon?: React.ReactNode;
  eyebrow?: string;
  title: string;
  meta?: string[];
  summary?: string;
  sections?: ExpandableCardSection[];
  children?: React.ReactNode;
  footnote?: string;
  action?: { label: string; href?: string; onClick?: () => void };
  cue?: string;
  className?: string;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const MORPH = {
  type: "spring",
  stiffness: 380,
  damping: 38,
  mass: 0.9,
} as const;
const PHONE = "(max-width: 639px)";

const noopSubscribe = () => () => {};

function subscribe(query: string) {
  return (callback: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", callback);
    return () => list.removeEventListener("change", callback);
  };
}

function useMedia(query: string) {
  return React.useSyncExternalStore(
    subscribe(query),
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function useFocusTrap(
  open: boolean,
  root: React.RefObject<HTMLElement | null>,
  initial: React.RefObject<HTMLElement | null>,
) {
  React.useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() =>
      initial.current?.focus({ preventScroll: true }),
    );
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !root.current) return;
      const items = root.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, root, initial]);
}

function useScrollLock(open: boolean) {
  React.useEffect(() => {
    if (!open) return;
    const { body, documentElement } = document;
    const gap = window.innerWidth - documentElement.clientWidth;
    const prev = {
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    body.style.overflow = "hidden";
    if (gap > 0) body.style.paddingRight = `${gap}px`;
    return () => {
      body.style.overflow = prev.overflow;
      body.style.paddingRight = prev.paddingRight;
    };
  }, [open]);
}

export function ExpandableCard({
  icon,
  eyebrow,
  title,
  meta = [],
  summary,
  sections = [],
  children,
  footnote,
  action,
  cue = "Lihat detail",
  className,
}: ExpandableCardProps) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const phone = useMedia(PHONE);
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const trigger = React.useRef<HTMLButtonElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const closeButton = React.useRef<HTMLButtonElement>(null);
  const drag = useDragControls();

  useFocusTrap(open, panel, closeButton);
  useScrollLock(open);

  const close = React.useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const morph = reduce ? { duration: 0 } : MORPH;
  const layout = (part: string) => `${id}-${part}`;

  const head = (variant: "card" | "open") => (
    <>
      <div className="flex items-center justify-between gap-3">
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-canvas text-accent">
            {icon}
          </div>
        )}
        {eyebrow && (
          <motion.p
            layoutId={layout("eyebrow")}
            layoutCrossfade={false}
            layout="position"
            transition={morph}
            className="font-mono text-xs font-bold text-ink-subtle"
          >
            {eyebrow}
          </motion.p>
        )}
      </div>

      <motion.h3
        layoutId={layout("title")}
        layoutCrossfade={false}
        layout="position"
        transition={morph}
        id={variant === "open" ? layout("label") : undefined}
        className="mt-4 text-sm font-bold leading-snug tracking-tight text-ink sm:text-[15px]"
      >
        {title}
      </motion.h3>

      {meta.length > 0 && (
        <motion.p
          layoutId={layout("meta")}
          layoutCrossfade={false}
          layout="position"
          transition={morph}
          className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-subtle"
        >
          {meta.map((m, i) => (
            <React.Fragment key={m}>
              {i > 0 && (
                <span
                  aria-hidden
                  className="size-[3px] rounded-full bg-current opacity-50"
                />
              )}
              <span>{m}</span>
            </React.Fragment>
          ))}
        </motion.p>
      )}
    </>
  );

  return (
    <>
      <motion.div
        layoutId={layout("panel")}
        layoutCrossfade={false}
        transition={morph}
        className={cn(
          "group relative min-w-0 rounded-2xl border border-hairline bg-surface transition-all duration-200 hover:border-ink hover:shadow-card",
          open && "invisible",
          className,
        )}
        style={{ borderRadius: 16 }}
      >
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="flex h-full w-full cursor-pointer flex-col p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink/25"
          style={{ borderRadius: 16 }}
        >
          {head("card")}
          {summary && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-muted">
              {summary}
            </p>
          )}
          <span className="mt-auto flex items-center gap-1 border-t border-surface-muted pt-3.5 text-xs font-semibold text-ink transition-colors group-hover:text-accent">
            <span>{cue}</span>
            <ArrowUpRight
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              strokeWidth={2}
            />
          </span>
        </button>
      </motion.div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-[1000] flex items-end justify-center font-sans sm:items-center sm:p-6">
                <motion.div
                  aria-hidden
                  className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: 1,
                    transition: { duration: 0.25, ease: EASE_OUT },
                  }}
                  exit={{ opacity: 0, transition: { duration: 0.18 } }}
                  onClick={close}
                />
                <motion.div
                  ref={panel}
                  layoutId={layout("panel")}
                  layoutCrossfade={false}
                  transition={morph}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={layout("label")}
                  className="relative flex max-h-[85dvh] w-full flex-col overflow-hidden border border-hairline bg-surface text-ink shadow-popover sm:max-h-[min(640px,85dvh)] sm:max-w-[520px]"
                  style={{ borderRadius: phone ? "16px 16px 0 0" : 16 }}
                  drag={phone && !reduce ? "y" : false}
                  dragControls={drag}
                  dragListener={false}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.6 }}
                  onDragEnd={(_, info: PanInfo) => {
                    if (info.offset.y > 120 || info.velocity.y > 600) close();
                  }}
                >
                  <motion.div
                    layout="position"
                    transition={morph}
                    className={cn(
                      "relative shrink-0 px-6 pt-6 pb-4",
                      phone && "touch-none",
                    )}
                    onPointerDown={(event) => phone && drag.start(event)}
                  >
                    {phone && (
                      <span
                        aria-hidden
                        className="absolute top-2 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-hairline"
                      />
                    )}
                    <div className="pr-10">{head("open")}</div>
                    <button
                      ref={closeButton}
                      type="button"
                      onClick={close}
                      aria-label="Tutup detail"
                      className="absolute top-5 right-5 grid size-8 cursor-pointer place-items-center rounded-lg text-ink-muted transition-colors duration-150 outline-none hover:bg-surface-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/20"
                    >
                      <X className="size-4" strokeWidth={2} />
                    </button>
                  </motion.div>

                  <motion.div
                    layout="position"
                    transition={morph}
                    className="min-h-0 flex-1 overflow-y-auto border-t border-surface-muted px-6 py-5"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: 0.35,
                        ease: EASE_OUT,
                        delay: reduce ? 0 : 0.08,
                      },
                    }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  >
                    <div className="space-y-4">
                      {sections.map((section) => (
                        <section key={section.title}>
                          <h4 className="text-xs font-bold text-ink">
                            {section.title}
                          </h4>
                          {section.body && (
                            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                              {section.body}
                            </p>
                          )}
                          {section.items && (
                            <ul className="mt-2 space-y-1.5">
                              {section.items.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2.5 text-xs leading-relaxed text-ink-muted"
                                >
                                  <span
                                    aria-hidden
                                    className="mt-[0.55em] h-1 w-1 shrink-0 rounded-full bg-accent"
                                  />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </section>
                      ))}
                      {children}
                    </div>
                  </motion.div>

                  {(footnote || action) && (
                    <motion.div
                      layout="position"
                      transition={morph}
                      className="flex shrink-0 items-center justify-between gap-4 border-t border-surface-muted bg-surface-subtle px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]"
                      initial={reduce ? false : { opacity: 0 }}
                      animate={{
                        opacity: 1,
                        transition: {
                          duration: 0.3,
                          delay: reduce ? 0 : 0.12,
                        },
                      }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    >
                      <span className="font-mono text-xs text-ink-subtle tabular-nums">
                        {footnote}
                      </span>
                      {action &&
                        (action.href ? (
                          <Link
                            href={action.href}
                            onClick={() => {
                              action.onClick?.();
                              setOpen(false);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink px-4 text-xs font-semibold text-canvas transition-colors hover:bg-accent"
                          >
                            <span>{action.label}</span>
                            <ArrowUpRight className="size-3.5" />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={action.onClick}
                            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-4 text-xs font-semibold text-canvas transition-colors hover:bg-accent"
                          >
                            {action.label}
                          </button>
                        ))}
                    </motion.div>
                  )}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

export default ExpandableCard;
