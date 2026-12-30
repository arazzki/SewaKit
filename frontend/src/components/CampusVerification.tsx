"use client";

import { useState } from "react";
import { CheckCircle2, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import { useRentalSession } from "@/context/RentalSessionContext";
import { api, toApiError } from "@/lib/api";

const DOMAIN = "@student.telkomuniversity.ac.id";

/** Verifikasi email kampus, wajib sebelum mengajukan sewa. Email untuk masuk tidak berubah. */
export default function CampusVerification() {
  const { session, updateSession } = useRentalSession();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setIsSending(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(toApiError(e).message);
    }
    setIsSending(false);
  };

  const sendCode = () =>
    run(async () => {
      const result = await api<{ message: string }>("/auth/campus-email", {
        method: "POST",
        body: { campus_email: email },
      });
      setSentTo(email.trim().toLowerCase());
      setCode("");
      toast.success(result.message);
    });

  const verify = () =>
    run(async () => {
      const result = await api<{ message: string; user: { campus_email: string } }>(
        "/auth/campus-email/verify",
        { method: "POST", body: { code } },
      );
      toast.success(result.message);
      updateSession({ campusEmail: result.user.campus_email });
    });

  if (session.campusEmail) {
    return (
      <Card className="p-6">
        <h2 className="text-base font-bold text-ink">Verifikasi Mahasiswa</h2>
        <p className="mt-2 flex items-start gap-2 text-xs text-forest">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">Terverifikasi dengan {session.campusEmail}</span>
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-6 text-xs">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <GraduationCap className="size-4 shrink-0 text-accent" />
          Verifikasi Mahasiswa
        </h2>
        <p className="mt-1.5 text-ink-muted">
          Wajib sebelum menyewa, cukup sekali. Kodenya dikirim ke email kampus Anda; email untuk masuk
          tidak berubah.
        </p>
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void (sentTo ? verify() : sendCode());
        }}
      >
        {sentTo ? (
          <div className="max-w-md">
            <label htmlFor="campus-code" className="mb-1.5 block font-medium text-ink">
              Kode 6 angka dari {sentTo}
            </label>
            <Input
              id="campus-code"
              autoFocus
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="font-mono tracking-widest"
            />
          </div>
        ) : (
          <div className="max-w-md">
            <label htmlFor="campus-email" className="mb-1.5 block font-medium text-ink">
              Email kampus
            </label>
            <Input
              id="campus-email"
              type="email"
              required
              autoComplete="email"
              placeholder={`nama${DOMAIN}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="font-semibold text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={isSending}>
            {isSending ? "Memproses..." : sentTo ? "Verifikasi" : "Kirim Kode"}
          </Button>
          {sentTo && (
            <>
              <Button variant="outline" size="sm" disabled={isSending} onClick={() => void sendCode()}>
                Kirim Ulang
              </Button>
              <Button variant="outline" size="sm" disabled={isSending} onClick={() => setSentTo(null)}>
                Ganti Email
              </Button>
            </>
          )}
        </div>
      </form>
    </Card>
  );
}
