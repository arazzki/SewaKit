import React from "react";
import { cx } from "@/utils/cx";

export type CardVariant =
  | "default"
  | "subtle"
  | "muted"
  | "elevated"
  | "interactive";

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: "div" | "article" | "section" | "aside";
  variant?: CardVariant;
}

const CARD_VARIANTS: Record<CardVariant, string> = {
  default: "glass-panel",
  subtle: "glass-panel-subtle",
  muted: "glass-panel-muted",
  elevated: "glass-panel-strong",
  interactive: "glass-panel-interactive",
};

export function Card({
  as: Component = "div",
  variant = "default",
  className,
  children,
  ...props
}: CardProps) {
  return (
    <Component
      className={cx("rounded-2xl border", CARD_VARIANTS[variant], className)}
      {...props}
    >
      {children}
    </Component>
  );
}

export default Card;
