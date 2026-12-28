import React from "react";
import { cx } from "@/utils/cx";

export type BadgeVariant =
  | "available"
  | "rented"
  | "hold"
  | "accent"
  | "danger"
  | "neutral"
  | "outline"
  | "dark";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const VARIANT_MAP: Record<BadgeVariant, { badge: string; dot: string }> = {
  available: {
    badge:
      "border-forest/20 bg-forest-subtle/80 text-forest backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]",
    dot: "bg-forest",
  },
  rented: {
    badge:
      "border-ink/12 bg-white/70 text-ink-muted backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]",
    dot: "bg-ink-subtle",
  },
  hold: {
    badge:
      "border-warning-border bg-warning-subtle/85 text-warning-ink backdrop-blur-md",
    dot: "bg-warning",
  },
  accent: {
    badge:
      "border-accent/25 bg-accent-subtle/85 text-accent-ink backdrop-blur-md",
    dot: "bg-accent",
  },
  danger: {
    badge:
      "border-danger-border bg-danger-subtle/85 text-danger backdrop-blur-md",
    dot: "bg-danger",
  },
  neutral: {
    badge:
      "border-ink/10 bg-white/65 text-ink-muted backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]",
    dot: "bg-ink-subtle",
  },
  outline: {
    badge:
      "border-ink/12 bg-white/70 text-ink backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]",
    dot: "bg-ink",
  },
  dark: {
    badge:
      "border-white/15 bg-ink/80 text-canvas backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
    dot: "bg-accent",
  },
};

export function Badge({
  variant = "neutral",
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  const style = VARIANT_MAP[variant];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap",
        style.badge,
        className,
      )}
      {...props}
    >
      {dot && <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />}
      {children}
    </span>
  );
}

export default Badge;
