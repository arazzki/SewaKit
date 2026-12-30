'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import Badge from '@/components/ui/badge';
import Button from '@/components/ui/button';
import Card from '@/components/ui/card';
import Input from '@/components/ui/input';
import { AlertCircle, CheckCircle2, LogOut } from 'lucide-react';
import { api, ApiError, toApiError } from '@/lib/api';
import { useRentalSession } from '@/context/RentalSessionContext';
import CampusVerification from '@/components/CampusVerification';
import { useConfirmLogout } from '@/components/useConfirmLogout';
import UserRating, { type Reputation } from '@/components/UserRating';
import BankAccountCard from './_components/BankAccountCard';

export default function ProfilePage() {
  const router = useRouter();
  const { session, isHydrating, updateSession } = useRentalSession();
  const confirmLogout = useConfirmLogout();

  const [user, setUser] = useState({
    name: '',
    nim: '',
    email: '',
    phone: '',
    prodi: '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [rating, setRating] = useState<Reputation | null>(null);
  useEffect(() => {
    if (!session.id) return;
    let isStale = false;
    api<{ summary: Reputation }>(`/reviews?user_id=${session.id}&per_page=1`)
      .then((result) => {
        if (!isStale) setRating(result.summary);
      })
      // Rating hanya pelengkap; profil tetap bisa dipakai tanpanya.
      .catch(() => {});
    return () => {
      isStale = true;
    };
  }, [session.id]);

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);
  const [savedAlert, setSavedAlert] = useState<string | null>(null);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  useEffect(() => {
    if (isHydrating) return;

    if (session.role === 'guest') {
      router.push('/login?redirect=/profile');
    }
  }, [session, isHydrating, router]);

  // Form diisi ulang hanya kalau data profilnya berubah, jadi ketikan tidak hilang karena hal lain.
  const profile = {
    name: session.name || '',
    nim: session.nim || '',
    email: session.email || '',
    phone: session.phone || '',
    prodi: session.prodi || '',
  };
  const profileKey = JSON.stringify(profile);
  const [loadedKey, setLoadedKey] = useState('');
  if (!isHydrating && session.role !== 'guest' && loadedKey !== profileKey) {
    setLoadedKey(profileKey);
    setUser(profile);
  }

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedAlert(null);
    setErrorAlert(null);
    setLoadingProfile(true);

    try {
      const res = await api<{
        message: string;
        user: {
          name: string;
          nim?: string | null;
          prodi?: string | null;
          email: string;
          phone?: string | null;
        };
      }>('/auth/profile', {
        method: 'PUT',
        body: {
          name: user.name,
          phone: user.phone,
        },
      });

      // Form ikut terisi ulang dari sesi, dan nama di navbar langsung berubah.
      updateSession({ name: res.user.name, phone: res.user.phone ?? undefined });
      setSavedAlert(res.message || 'Data profil berhasil diperbarui.');
    } catch (err) {
      setErrorAlert(
        err instanceof Error ? err.message : 'Gagal memperbarui profil.',
      );
    } finally {
      setLoadingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedAlert(null);
    setErrorAlert(null);

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setErrorAlert('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setLoadingPassword(true);
    try {
      await api('/auth/password', {
        method: 'PUT',
        body: {
          current_password: passwordData.currentPassword,
          password: passwordData.newPassword,
          password_confirmation: passwordData.confirmPassword,
        },
      });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSavedAlert('Kata sandi berhasil diperbarui. Perangkat lain harus masuk ulang.');
    } catch (err) {
      setErrorAlert(
        err instanceof ApiError && err.status === 429
          ? 'Terlalu banyak percobaan. Coba lagi dalam satu menit.'
          : toApiError(err).message,
      );
    } finally {
      setLoadingPassword(false);
    }
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Profil & Keamanan"
      />

      <div className="page-container space-y-6 py-10">
        {savedAlert && (
          <div className="flex items-center justify-between rounded-xl border border-forest/25 bg-forest-subtle px-4 py-3 text-xs font-medium text-forest">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="size-4" />
              {savedAlert}
            </span>
            <button onClick={() => setSavedAlert(null)} className="font-semibold underline">
              Tutup
            </button>
          </div>
        )}

        {errorAlert && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            <span className="flex items-center gap-2">
              <AlertCircle className="size-4" />
              {errorAlert}
            </span>
            <button onClick={() => setErrorAlert(null)} className="font-semibold underline">
              Tutup
            </button>
          </div>
        )}

        <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-ink flex items-center justify-center text-canvas font-mono text-xl font-bold">
              {(user.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-ink">
                  {user.name || 'Memuat...'}
                </h2>
                <Badge variant="available" dot>
                  {session.role === 'moderator' ? 'Moderator' : 'Mahasiswa Aktif'}
                </Badge>
              </div>
              <p className="text-xs text-ink-muted mt-1">
                {user.nim ? (
                  <>
                    NIM <span className="font-mono font-medium text-ink">{user.nim}</span>
                    {user.prodi ? ' • ' : ''}
                  </>
                ) : null}
                {user.prodi}
              </p>
              {session.id && session.role !== 'moderator' && rating && (
                <UserRating userId={session.id} rating={rating} className="mt-1.5" />
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => void confirmLogout()}
            className="text-xs"
          >
            <LogOut className="size-3.5" />
            <span>Keluar</span>
          </Button>
        </Card>

        <Card className="p-6">
          <h3 className="text-base font-bold text-ink mb-4">
            Informasi Pribadi &amp; Kontak COD
          </h3>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Nama Lengkap
                </label>
                <Input
                  type="text"
                  required
                  value={user.name}
                  onChange={(e) => setUser({ ...user, name: e.target.value })}
                  className="bg-canvas focus:bg-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  NIM
                </label>
                <Input type="text" value={user.nim} disabled className="font-mono" />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Email
                </label>
                <Input type="email" value={user.email} disabled />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Nomor WhatsApp (untuk COD)
                </label>
                <Input
                  type="tel"
                  value={user.phone}
                  onChange={(e) => setUser({ ...user, phone: e.target.value })}
                  className="bg-canvas font-mono focus:bg-surface"
                />
              </div>
            </div>

            <Button type="submit" disabled={loadingProfile}>
              {loadingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </form>
        </Card>

        {session.role === 'mahasiswa' && <CampusVerification />}

        {session.role !== 'moderator' && <BankAccountCard />}

        <Card className="p-6">
          <h3 className="text-base font-bold text-ink mb-4">
            Ubah Kata Sandi
          </h3>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Kata Sandi Saat Ini
                </label>
                <Input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordData.currentPassword}
                  onChange={(e) =>
                    setPasswordData({ ...passwordData, currentPassword: e.target.value })
                  }
                  className="bg-canvas focus:bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Kata Sandi Baru
                </label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordData.newPassword}
                  onChange={(e) =>
                    setPasswordData({ ...passwordData, newPassword: e.target.value })
                  }
                  className="bg-canvas focus:bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5">
                  Ulangi Sandi Baru
                </label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={passwordData.confirmPassword}
                  onChange={(e) =>
                    setPasswordData({ ...passwordData, confirmPassword: e.target.value })
                  }
                  className="bg-canvas focus:bg-surface"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="outline"
              disabled={loadingPassword}
              className="border-ink hover:bg-ink hover:text-canvas"
            >
              {loadingPassword ? 'Menyimpan...' : 'Perbarui Kata Sandi'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}