"use client";
/**
 * Glide Pill Tabs (Dotmira catalog)
 * Author: henriquegpb
 * Source: Microkit
 * License: MIT
 * Credits: Microkit — Copyright (c) 2026 Henrique Barone, MIT License
 * Retrieved: 2026-11-18. Dotmira added this header; adapted as controlled SewaKit category filter tabs.
 * Database: Dotmira Catalog © IP A. O. Ivanenko
 * Ref: dm-f4704ada1caf90ca
 * License text:
 * MIT License
 *
 * Copyright (c) 2026 Henrique Barone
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

import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface GlidePillOption {
  key: string;
  label: string;
  count?: number;
}

export interface GlidePillTabsProps {
  options: GlidePillOption[];
  value: string;
  onChange: (key: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function GlidePillTabs({
  options,
  value,
  onChange,
  ariaLabel = "Kategori",
  className,
}: GlidePillTabsProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const glideRef = useRef<HTMLSpanElement>(null);
  const placedRef = useRef(false);

  useIsomorphicLayoutEffect(() => {
    const track = trackRef.current;
    const indicator = indicatorRef.current;
    if (!track || !indicator) return;

    const place = (animate: boolean) => {
      const tab = track.querySelector<HTMLElement>(
        `[data-key="${CSS.escape(value)}"]`,
      );
      if (!tab) return;
      if (!animate) indicator.style.transition = "none";
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
      indicator.style.width = `${tab.offsetWidth}px`;
      indicator.dataset.visible = "";
      if (!animate) {
        void indicator.offsetWidth;
        indicator.style.transition = "";
      }
      const left = tab.offsetLeft - 24;
      const right = tab.offsetLeft + tab.offsetWidth + 24;
      if (left < track.scrollLeft) {
        track.scrollTo({ left, behavior: animate ? "smooth" : "auto" });
      } else if (right > track.scrollLeft + track.clientWidth) {
        track.scrollTo({
          left: right - track.clientWidth,
          behavior: animate ? "smooth" : "auto",
        });
      }
    };

    place(placedRef.current);
    placedRef.current = true;

    let lastWidth = track.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const width = track.getBoundingClientRect().width;
      if (Math.abs(width - lastWidth) < 0.5) return;
      lastWidth = width;
      place(false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [value, options]);

  useEffect(() => {
    const track = trackRef.current;
    const glide = glideRef.current;
    if (!track || !glide) return;

    const controller = new AbortController();
    const { signal } = controller;
    let shown = false;

    const place = (tab: HTMLElement) => {
      const bounds = track.getBoundingClientRect();
      const rect = tab.getBoundingClientRect();
      const x = rect.left - bounds.left + track.scrollLeft - track.clientLeft;
      const y = rect.top - bounds.top + track.scrollTop - track.clientTop;
      if (!shown) glide.style.transition = "opacity 180ms ease";
      glide.style.transform = `translate(${x}px, ${y}px)`;
      glide.style.width = `${rect.width}px`;
      glide.style.height = `${rect.height}px`;
      if (!shown) {
        void glide.offsetWidth;
        glide.style.transition = "";
        shown = true;
      }
      glide.dataset.visible = "";
    };

    const hide = () => {
      shown = false;
      delete glide.dataset.visible;
    };

    for (const type of ["pointerover", "focusin"]) {
      track.addEventListener(
        type,
        (event) => {
          const tab =
            event.target instanceof Element
              ? event.target.closest<HTMLElement>("[data-pill-tab]")
              : null;
          if (tab && track.contains(tab)) place(tab);
        },
        { signal },
      );
    }
    track.addEventListener("pointerleave", hide, { signal });
    track.addEventListener(
      "focusout",
      (event) => {
        const inside =
          event.relatedTarget instanceof Node &&
          track.contains(event.relatedTarget);
        if (!inside && !track.matches(":hover")) hide();
      },
      { signal },
    );

    return () => controller.abort();
  }, []);

  return (
    <div
      className={cn(
        "relative flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-hairline bg-surface-subtle p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
      role="tablist"
      aria-label={ariaLabel}
      ref={trackRef}
    >
      <span
        className="pointer-events-none absolute top-0 left-0 z-0 block size-0 rounded-full bg-surface-muted opacity-0 transition-[transform,width,height,opacity] duration-300 ease-[cubic-bezier(.32,.72,0,1)] data-[visible]:opacity-100 motion-reduce:transition-opacity"
        ref={glideRef}
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute inset-y-1 left-0 z-0 block w-0 rounded-full bg-ink opacity-0 transition-[transform,width,opacity] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)] data-[visible]:opacity-100 motion-reduce:transition-opacity"
        ref={indicatorRef}
        aria-hidden="true"
      />
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            className="relative z-[1] m-0 flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-0 bg-transparent px-3.5 text-xs font-medium leading-none text-ink-muted transition-colors duration-[260ms] ease-[cubic-bezier(.4,0,.2,1)] hover:text-ink focus-visible:outline focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-ink/50 data-[selected]:text-canvas data-[selected]:hover:text-canvas"
            data-pill-tab=""
            data-key={option.key}
            data-selected={selected || undefined}
            aria-selected={selected}
            onClick={() => onChange(option.key)}
          >
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none transition-colors",
                  selected
                    ? "bg-surface/15 text-canvas"
                    : "bg-surface-muted text-ink-subtle",
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default GlidePillTabs;
