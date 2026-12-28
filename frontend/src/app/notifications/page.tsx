'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2, Trash2, Package, ShieldAlert, Monitor } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import PageHeader from '@/components/PageHeader';
import Button from '@/components/ui/button';
import { api, toApiError, type ApiError } from '@/lib/api';
import { announceUnread } from '@/lib/notifications';

type NotifType = 'transaksi' | 'pengingat' | 'sistem';

interface Notification {
  id: number;
  type: NotifType;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  /** Null untuk kabar yang bukan tentang satu pesanan, misalnya penarikan dana. */
  rentalId: number | null;
}

interface NotificationPage {
  data: Notification[];
  meta: { current_page: number; last_page: number };
  unreadCount: number;
}

type Tab = 'semua' | NotifType;

function fetchNotifications(tab: Tab, page: number): Promise<NotificationPage> {
  const query = new URLSearchParams({ page: String(page) });
  if (tab !== 'semua') query.set('type', tab);
  return api<NotificationPage>(`/notifications?${query}`);
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>('semua');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Titik merah di navbar mengikuti angka di halaman ini.
  useEffect(() => {
    if (!isLoading && !error) announceUnread(unreadCount);
  }, [isLoading, error, unreadCount]);

  useEffect(() => {
    // Abaikan jawaban lama kalau pengguna sudah pindah tab.
    let isStale = false;

    fetchNotifications(activeTab, 1)
      .then((result) => {
        if (isStale) return;
        setNotifications(result.data);
        setUnreadCount(result.unreadCount);
        setPage(1);
        setLastPage(result.meta.last_page);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setError(toApiError(e));
      })
      .finally(() => {
        if (!isStale) setIsLoading(false);
      });

    return () => {
      isStale = true;
    };
  }, [activeTab, reloadKey]);

  const changeTab = (tab: Tab) => {
    if (tab === activeTab) return;
    setIsLoading(true);
    setNotifications([]);
    setActiveTab(tab);
  };

  const reload = () => {
    setIsLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  };

  const loadMore = async () => {
    const tab = activeTab;
    setIsLoading(true);
    try {
      const result = await fetchNotifications(tab, page + 1);
      setNotifications((prev) => {
        // Data baru bisa menggeser halaman, jadi lewati yang sudah tampil.
        const shown = new Set(prev.map((n) => n.id));
        return [...prev, ...result.data.filter((n) => !shown.has(n.id))];
      });
      setPage(result.meta.current_page);
      setLastPage(result.meta.last_page);
      setUnreadCount(result.unreadCount);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (notif: Notification) => {
    if (notif.isRead) return;
    try {
      await api(`/notifications/${notif.id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (e) {
      toast.error(toApiError(e).message);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('Semua notifikasi ditandai telah dibaca');
    } catch (e) {
      toast.error(toApiError(e).message);
    }
  };

  const deleteNotification = async (e: React.MouseEvent, notif: Notification) => {
    e.stopPropagation();
    try {
      await api(`/notifications/${notif.id}`, { method: 'DELETE' });
      setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      if (!notif.isRead) setUnreadCount((count) => Math.max(0, count - 1));
    } catch (err) {
      toast.error(toApiError(err).message);
    }
  };

  const getIcon = (type: NotifType) => {
    if (type === 'transaksi') return <Package className="h-4 w-4 text-forest" />;
    if (type === 'pengingat') return <ShieldAlert className="h-4 w-4 text-accent" />;
    return <Monitor className="h-4 w-4 text-ink" />;
  };

  const getIconBg = (type: NotifType) => {
    if (type === 'transaksi') return 'bg-forest-subtle border-forest/20';
    if (type === 'pengingat') return 'bg-accent/10 border-accent/25';
    return 'bg-surface-muted border-hairline';
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        title="Notifikasi"
        actions={
          unreadCount > 0 ? (
            <button
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-medium text-canvas hover:bg-ink-muted transition"
            >
              <CheckCheck className="h-4 w-4" /> Tandai Semua Dibaca ({unreadCount})
            </button>
          ) : undefined
        }
      />

      <div className="page-container py-10">
        <div className="mb-6 flex flex-wrap gap-2 border-b border-hairline pb-4">
          {(['semua', 'transaksi', 'pengingat', 'sistem'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => changeTab(tab)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === tab
                  ? 'bg-ink text-canvas font-semibold'
                  : 'border border-hairline bg-surface text-ink-muted hover:border-ink hover:text-ink'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <AnimatePresence>
            {notifications.map((notif) => (
              <motion.div
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
                key={notif.id}
                onClick={() => markAsRead(notif)}
                className={`group relative rounded-2xl border p-5 flex items-start gap-4 transition cursor-pointer ${
                  notif.isRead
                    ? 'bg-surface border-hairline'
                    : 'bg-surface-subtle border-ink shadow-card'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${getIconBg(
                    notif.type
                  )}`}
                >
                  {getIcon(notif.type)}
                </div>

                <div className="flex-1 pr-10">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
                    <h4
                      className={`text-sm ${
                        notif.isRead
                          ? 'font-medium text-ink-muted'
                          : 'font-bold text-ink'
                      }`}
                    >
                      {notif.rentalId ? (
                        // Tautannya melebar ke seluruh kartu.
                        <Link
                          href={`/rentals/${notif.rentalId}`}
                          className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink"
                        >
                          {notif.title}
                        </Link>
                      ) : (
                        notif.title
                      )}
                    </h4>
                    <span className="font-mono text-xs text-ink-subtle whitespace-nowrap">
                      {notif.time}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {notif.message}
                  </p>
                  {notif.rentalId && (
                    <span className="mt-1.5 block text-xs font-semibold text-accent-ink">Lihat pesanan →</span>
                  )}
                </div>

                <button
                  onClick={(e) => deleteNotification(e, notif)}
                  className="absolute right-4 top-1/2 z-10 -translate-y-1/2 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-2 text-ink-subtle hover:text-accent hover:bg-surface-muted rounded-xl transition-all"
                  aria-label="Hapus notifikasi"
                >
                  <Trash2 className="h-4 w-4" />
                </button>

                {!notif.isRead && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1 bg-accent rounded-r-md" />
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {isLoading && (
            <div className="flex justify-center py-10" role="status" aria-label="Memuat notifikasi">
              <Loader2 className="h-6 w-6 animate-spin text-ink-subtle" />
            </div>
          )}

          {!isLoading && error && (
            <div className="rounded-2xl border border-dashed border-hairline bg-surface py-14 text-center">
              <Bell className="mx-auto h-8 w-8 text-ink-subtle mb-2" />
              <p className="mb-4 text-sm font-medium text-ink-muted">
                {error.status === 401 ? 'Masuk untuk melihat notifikasi Anda.' : error.message}
              </p>
              {error.status === 401 ? (
                <Button href="/login?redirect=/notifications" size="sm">Masuk</Button>
              ) : (
                <Button onClick={reload} variant="outline" size="sm">Coba Lagi</Button>
              )}
            </div>
          )}

          {!isLoading && !error && page < lastPage && (
            <div className="flex justify-center pt-2">
              <Button onClick={loadMore} variant="outline" size="sm">Muat Lebih Banyak</Button>
            </div>
          )}

          {!isLoading && !error && page >= lastPage && notifications.length === 0 && (
            <div className="rounded-2xl border border-dashed border-hairline bg-surface py-14 text-center">
              <Bell className="mx-auto h-8 w-8 text-ink-subtle mb-2" />
              <p className="text-sm font-medium text-ink-muted">
                Tidak ada notifikasi pada kategori ini.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
