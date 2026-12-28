import React from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="border-b border-white/65 bg-white/55 backdrop-blur-xl shadow-[0_8px_24px_-16px_rgba(20,20,19,0.12),inset_0_1px_0_rgba(255,255,255,0.85)]">
      <div className="page-container flex flex-wrap items-end justify-between gap-4 py-7">
        <div>
          {eyebrow && (
            <span className="text-xs font-semibold text-accent-ink">
              {eyebrow}
            </span>
          )}
          <h1
            className={`${eyebrow ? "mt-1 " : ""}text-2xl font-bold tracking-tight text-ink sm:text-3xl`}
          >
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}
