"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import AuthCard, { AuthMessage } from "@/components/AuthCard";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { api, clearToken, toApiError } from "@/lib/api";

function ResetForm() {
  const params = useSearchParams();
  const email = params.get("email");
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);

  if (!email || !token) {
    return (
      <>
        <AuthMessage tone="error">Tautan tidak lengkap. Minta tautan baru.</AuthMessage>
        <Button href="/forgot-password" size="sm">Minta Tautan Baru</Button>
      </>
    );
  }

  if (isDone) {
    return (
      <>
        <AuthMessage tone="success">Kata sandi berhasil diganti. Semua perangkat harus masuk ulang.</AuthMessage>
        <Button href="/login" size="lg" className="w-full text-xs font-semibold">Masuk</Button>
      </>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    setIsSending(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { email, token, password, password_confirmation: confirmation },
      });
      // Token lama di browser ini ikut dicabut server.
      clearToken();
      setIsDone(true);
    } catch (err) {
      setError(toApiError(err).message);
    }
    setIsSending(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      <p className="break-words text-xs text-ink-muted">
        Untuk akun <strong className="text-ink">{email}</strong>
      </p>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-ink">
          Kata sandi baru (minimal 8 karakter)
        </label>
        <Input
          id="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="bg-surface-subtle focus:bg-surface"
        />
      </div>
      <div>
        <label htmlFor="password-confirmation" className="mb-1.5 block text-xs font-medium text-ink">
          Ulangi kata sandi baru
        </label>
        <Input
          id="password-confirmation"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          className="bg-surface-subtle focus:bg-surface"
        />
      </div>
      <Button type="submit" size="lg" disabled={isSending} className="w-full text-xs font-semibold">
        {isSending ? "Menyimpan..." : "Simpan Kata Sandi"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Buat Kata Sandi Baru">
      <Suspense fallback={<p className="text-xs text-ink-subtle">Memuat...</p>}>
        <ResetForm />
      </Suspense>
    </AuthCard>
  );
}
