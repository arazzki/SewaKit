'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  GraduationCap,
  KeyRound,
  ArrowRight,
  Lock,
  AlertCircle,
  MailCheck,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import Button from '@/components/ui/button';
import Card from '@/components/ui/card';
import Input from '@/components/ui/input';
import { useRentalSession } from '@/context/RentalSessionContext';

function sanitizeRedirect(raw: string | null, fallback: string): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return fallback;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const { loginWithApi, logout } = useRentalSession();

  const [roleTab, setRoleTab] = useState<'mahasiswa' | 'admin'>('mahasiswa');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [otp, setOtp] = useState('');
  /** Kata sandinya benar dan kode sudah dikirim ke email admin. */
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const studentDestination = sanitizeRedirect(redirectParam, '/catalog');

  const switchTab = (tab: 'mahasiswa' | 'admin') => {
    setRoleTab(tab);
    setError(null);
    leaveOtpStep();
  };

  const leaveOtpStep = () => {
    setIsOtpStep(false);
    setOtp('');
    setNotice(null);
  };

  /** Tanpa kode, server mengirim kode baru ke email admin. */
  const logIn = async (code?: string) => {
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const identifier = (roleTab === 'mahasiswa' ? email : adminEmail).trim();
      const user = await loginWithApi(identifier, password, code);

      if (!user) {
        setIsOtpStep(true);
        setOtp('');
        setNotice('Kode 6 angka sudah dikirim ke email Anda. Berlaku 10 menit.');
        return;
      }

      if (roleTab === 'admin') {
        if (user.role !== 'moderator') {
          await logout();
          setError('Akun ini tidak memiliki akses moderator.');
          return;
        }
        router.push('/admin/dashboard');
        return;
      }

      router.push(user.role === 'moderator' ? '/admin/dashboard' : studentDestination);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Email/NIM atau kata sandi salah.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void logIn(isOtpStep ? otp : undefined);
  };

  return (
    <Card variant="elevated" className="w-full max-w-md p-7 sm:p-8">
      <div className="mb-6 flex items-center justify-between border-b border-surface-muted pb-5">
        <BrandLogo size="lg" theme="light" showTagline className="shrink" taglineClassName="whitespace-normal leading-snug" />
      </div>

      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-ink">
          Masuk ke Akun SewaKit
        </h1>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl border border-hairline bg-canvas p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => switchTab('mahasiswa')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 transition ${
            roleTab === 'mahasiswa'
              ? 'bg-ink text-canvas font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <GraduationCap className="size-3.5" />
          <span>Mahasiswa</span>
        </button>
        <button
          type="button"
          onClick={() => switchTab('admin')}
          className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 transition ${
            roleTab === 'admin'
              ? 'bg-ink text-canvas font-semibold'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <ShieldCheck className="size-3.5" />
          <span>Moderator</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-forest/25 bg-forest-subtle p-3 text-xs font-medium text-forest">
          <MailCheck className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {isOtpStep ? null : roleTab === 'mahasiswa' ? (
          <div>
            <label htmlFor="login" className="mb-1.5 block text-xs font-medium text-ink">
              Email atau NIM
            </label>
            <Input
              id="login"
              type="text"
              required
              autoComplete="username"
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-surface-subtle focus:bg-surface"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-medium text-ink">
              Email Moderator
            </label>
            <Input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              placeholder="nama@email.com"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="bg-surface-subtle font-mono focus:bg-surface"
            />
          </div>
        )}

        <div className={isOtpStep ? 'hidden' : undefined}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
            <label htmlFor="password" className="font-medium text-ink">
              Kata Sandi
            </label>
            <Link href="/forgot-password" className="font-semibold text-accent-ink hover:underline">
              Lupa kata sandi?
            </Link>
          </div>
          <Input
            id="password"
            autoComplete="current-password"
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="size-4" />}
            className="bg-surface-subtle focus:bg-surface"
          />
        </div>

        {isOtpStep && (
          <div>
            <label htmlFor="admin-otp" className="mb-1.5 block text-xs font-medium text-ink">
              Kode dari email
            </label>
            <Input
              id="admin-otp"
              autoComplete="one-time-code"
              type="text"
              inputMode="numeric"
              autoFocus
              required
              maxLength={6}
              pattern="[0-9]{6}"
              title="6 angka"
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              leftIcon={<KeyRound className="size-4 text-accent" />}
              className="bg-surface-subtle font-mono font-bold tracking-[0.25em] focus:bg-surface"
            />
          </div>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={loading}
          className="w-full text-xs font-semibold"
        >
          <span>
            {loading
              ? 'Memproses...'
              : isOtpStep
                ? 'Verifikasi & Masuk'
                : 'Masuk'}
          </span>
          <ArrowRight className="size-3.5" />
        </Button>

        {isOtpStep && (
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-accent-ink">
            <button type="button" onClick={leaveOtpStep} className="cursor-pointer hover:underline">
              ← Ganti akun
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void logIn()}
              className="cursor-pointer hover:underline disabled:opacity-60"
            >
              Kirim ulang kode
            </button>
          </div>
        )}
      </form>

      <div className="mt-5 flex items-center justify-between border-t border-surface-muted pt-4 text-xs text-ink-muted">
        <span>Belum punya akun?</span>
        <Link href="/register" className="font-semibold text-accent-ink hover:underline">
          Daftar sekarang →
        </Link>
      </div>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-[82vh] flex-col items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="h-[34rem] w-full max-w-md animate-pulse rounded-2xl border border-hairline bg-surface" />
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}