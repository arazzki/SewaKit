import React from "react";
import Link from "next/link";
import { cx } from "@/utils/cx";

export type ButtonVariant =
  | "default"
  | "primary"
  | "accent"
  | "forest"
  | "outline"
  | "secondary"
  | "ghost"
  | "danger"
  | "danger-solid";

export type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon";

type BaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children?: React.ReactNode;
};

export type ButtonAsButtonProps = BaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> & {
    href?: undefined;
  };

export type ButtonAsLinkProps = BaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps | "href"> & {
    href: string;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    "border border-ink bg-ink text-canvas hover:bg-ink-muted hover:border-ink-muted shadow-[0_8px_20px_-10px_rgba(20,20,19,0.5)]",
  primary:
    "border border-ink bg-ink text-canvas hover:bg-ink-muted hover:border-ink-muted shadow-[0_8px_20px_-10px_rgba(20,20,19,0.5)]",
  accent:
    "border border-accent bg-accent text-white hover:bg-accent-hover hover:border-accent-hover shadow-[0_8px_22px_-8px_rgba(200,62,43,0.55)]",
  forest:
    "border border-confirm bg-confirm text-white hover:bg-confirm-hover hover:border-confirm-hover shadow-[0_8px_20px_-10px_rgba(31,122,77,0.45)]",
  outline:
    "border border-ink/12 bg-white/60 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md hover:border-ink/35 hover:bg-white/85",
  secondary:
    "border border-ink/10 bg-surface-muted/65 text-ink backdrop-blur-md hover:bg-surface-strong/80",
  ghost:
    "border border-transparent bg-transparent text-ink-muted hover:bg-white/55 hover:text-ink hover:backdrop-blur-md",
  danger:
    "border border-danger bg-surface text-danger hover:bg-danger hover:text-white",
  "danger-solid":
    "border border-danger bg-danger text-white hover:bg-danger-hover hover:border-danger-hover shadow-2xs",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "h-8 rounded-lg px-3 text-xs gap-1",
  sm: "h-10 rounded-xl px-3.5 py-1.5 text-xs gap-1.5",
  md: "h-11 rounded-xl px-4.5 py-2 text-xs gap-2",
  lg: "h-12 rounded-xl px-5.5 py-2.5 text-sm gap-2",
  icon: "size-10 rounded-xl p-0",
};

/** Sama untuk semua varian, supaya tombol nonaktif tetap terbaca dan jelas tidak bisa diklik. */
const DISABLED_CLASSES =
  "disabled:pointer-events-none disabled:border-hairline disabled:bg-surface-strong disabled:text-ink-subtle disabled:shadow-none";

export function buttonClasses({
  variant = "default",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cx(
    "inline-flex cursor-pointer items-center justify-center font-medium transition-all duration-150 active:scale-[0.985] select-none",
    DISABLED_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export function Button(props: ButtonProps) {
  const { variant = "default", size = "md", className } = props;
  const classes = buttonClasses({ variant, size, className });

  if ("href" in props && typeof props.href === "string") {
    const {
      href,
      variant: _v,
      size: _s,
      className: _c,
      children,
      ...linkRest
    } = props;
    void _v;
    void _s;
    void _c;
    return (
      <Link href={href} className={classes} {...linkRest}>
        {children}
      </Link>
    );
  }

  const {
    type = "button",
    variant: _v,
    size: _s,
    className: _c,
    ...buttonRest
  } = props as ButtonAsButtonProps;
  void _v;
  void _s;
  void _c;

  return <button type={type} className={classes} {...buttonRest} />;
}

export default Button;
