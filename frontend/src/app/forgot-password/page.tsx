"use client";

import { useState } from "react";
import Link from "next/link";
import AuthCard, { AuthMessage } from "@/components/AuthCard";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { api, toApiError } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSending(true);
    try {
      const { message } = await api<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      setSentMessage(message);
    } catch (err) {
      setError(toApiError(err).message);
    }
    setIsSending(false);
  };

  return (
    <AuthCard title="Lupa Kata Sandi">
      {error && <AuthMessage tone="error">{error}</AuthMessage>}
      {sentMessage ? (
        <>
          <AuthMessage tone="success">{sentMessage}</AuthMessage>
          <p className="text-xs text-ink-muted">Buka email Anda. Tautannya berlaku 60 menit.</p>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-ink">
              Email akun Anda
            </label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-surface-subtle focus:bg-surface"
            />
          </div>
          <Button type="submit" size="lg" disabled={isSending} className="w-full text-xs font-semibold">
            {isSending ? "Mengirim..." : "Kirim Tautan"}
          </Button>
        </form>
      )}
      <div className="mt-5 border-t border-surface-muted pt-4 text-xs">
        <Link href="/login" className="font-semibold text-accent-ink hover:underline">
          ← Kembali ke Masuk
        </Link>
      </div>
    </AuthCard>
  );
}
