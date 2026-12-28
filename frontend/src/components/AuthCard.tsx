import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import Card from "@/components/ui/card";

/** Bingkai halaman akun yang berisi satu form pendek. */
export default function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[82vh] flex-col items-center justify-center px-4 py-12">
      <Card variant="elevated" className="w-full max-w-md p-7 sm:p-8">
        <div className="mb-6 flex items-center justify-between border-b border-surface-muted pb-5">
          <BrandLogo size="lg" theme="light" showTagline className="shrink" taglineClassName="whitespace-normal leading-snug" />
        </div>
        <h1 className="mb-5 text-xl font-bold tracking-tight text-ink">{title}</h1>
        {children}
      </Card>
    </div>
  );
}

export function AuthMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const isError = tone === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`mb-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
        isError
          ? "border-danger-border bg-danger-subtle text-danger"
          : "border-forest/25 bg-forest-subtle text-forest"
      }`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
