"use client";
/**
 * Expand Details (Dotmira catalog)
 * Author: Watermelon Corp
 * Source: Watermelon UI
 * License: MIT
 * Credits: Watermelon UI © Watermelon Corp, MIT License
 * Retrieved: 2026-10-27. Dotmira added this header; adapted for SewaKit theme and reusable props.
 * Database: Dotmira Catalog © IP A. O. Ivanenko
 * Ref: dm-f4704ada1caf90ca
 * License text:
 * MIT License
 *
 * Copyright (c) 2026 Watermelon Platform Contributors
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
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown } from "lucide-react";
import useMeasure from "react-use-measure";
import { cn } from "@/lib/utils";

export interface ExpandDetailItem {
  label: string;
  value: React.ReactNode;
  fullWidth?: boolean;
}

export interface ExpandDetailsProps {
  label?: string;
  summary?: React.ReactNode;
  items: ExpandDetailItem[];
  defaultOpen?: boolean;
  className?: string;
}

const SPRING_CONFIG = {
  type: "spring",
  stiffness: 260,
  damping: 26,
  mass: 0.9,
} as const;

export function ExpandDetails({
  label = "Detail Sewa",
  summary,
  items,
  defaultOpen = false,
  className,
}: ExpandDetailsProps) {
  const [isOpen, setIsOpen] = React.useState(defaultOpen);
  const [ref, bounds] = useMeasure({ offsetSize: true });
  const contentId = React.useId();

  return (
    <motion.div
      initial={false}
      animate={{
        height: bounds.height > 0 ? bounds.height : "auto",
      }}
      transition={{
        height: SPRING_CONFIG,
      }}
      className={cn(
        "glass-panel-subtle overflow-hidden rounded-xl border transition-colors",
        isOpen && "border-ink/20 bg-white/75",
        className,
      )}
    >
      <div ref={ref} className="px-3 py-2">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-controls={contentId}
          className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <motion.span
              animate={{ rotate: isOpen ? 0 : -90 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="inline-flex items-center justify-center text-ink-subtle"
            >
              <ChevronDown className="size-3.5 stroke-2" />
            </motion.span>
            <span className="font-semibold text-ink">{label}</span>
          </span>

          {summary && !isOpen && (
            <span className="truncate text-2xs font-normal text-ink-subtle">
              {summary}
            </span>
          )}
        </button>

        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              id={contentId}
              initial={{ opacity: 0, filter: "blur(4px)", y: 8 }}
              animate={{
                opacity: 1,
                filter: "blur(0px)",
                y: 0,
                transition: { type: "spring", duration: 0.32, bounce: 0 },
              }}
              exit={{
                opacity: 0,
                filter: "blur(4px)",
                y: 4,
                transition: { duration: 0.16 },
              }}
              className="overflow-hidden"
            >
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-surface-muted pt-2.5">
                {items.map((entry) => (
                  <div
                    key={entry.label}
                    className={cn("min-w-0", entry.fullWidth && "col-span-2")}
                  >
                    <div className="text-2xs font-medium text-ink-subtle">
                      {entry.label}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-ink">
                      {entry.value}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export default ExpandDetails;
