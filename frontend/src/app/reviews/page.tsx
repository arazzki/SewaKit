'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { User, ImagePlus, ThumbsUp, X, Loader2, CheckCircle2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { RatingStars } from '@/components/foundations/rating-stars';
import { RatingBadge } from '@/components/foundations/rating-badge';
import { confirmAction } from '@/components/ConfirmDialog';
import PageHeader from '@/components/PageHeader';
import Button from '@/components/ui/button';
import Card from '@/components/ui/card';
import { api, toApiError } from '@/lib/api';

interface Review {
  id: number;
  user: string;
  reviewerRole: 'penyewa' | 'pemilik';
  rating: number;
  date: string;
  comment: string;
  image: string | null;
  helpful: number;
  ownerReply: string | null;
  /** True jika pengguna yang login adalah pihak yang diulas dan belum menanggapi. */
  canReply: boolean;
}

interface ReviewPage {
  data: Review[];
  meta: { current_page: number; last_page: number };
  summary: { average: number; total: number };
  /** Nama barang atau pengguna yang sedang disaring. */
  subject: string | null;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Baca ID dari query string; selain bilangan bulat positif dianggap kosong. */
function parseId(value: string | null): string | null {
  return value && /^[1-9]\d*$/.test(value) ? value : null;
}

function fetchReviews(itemId: string | null, userId: string | null, page: number): Promise<ReviewPage> {
  const query = new URLSearchParams({ page: String(page) });
  if (itemId) query.set('item_id', itemId);
  else if (userId) query.set('user_id', userId);
  return api<ReviewPage>(`/reviews?${query}`);
}

/**
 * /reviews            semua ulasan
 * /reviews?item=7     ulasan untuk satu barang
 * /reviews?user=3     ulasan yang diterima satu pengguna
 * /reviews?rental=12  sekaligus membuka form ulasan untuk transaksi itu
 */
function ReviewsContent() {
  const searchParams = useSearchParams();
  const itemId = parseId(searchParams.get('item'));
  const userId = parseId(searchParams.get('user'));
  const rentalId = parseId(searchParams.get('rental'));

  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewPage['summary']>({ average: 0, total: 0 });
  const [subject, setSubject] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [image, setImage] = useState<{ file: File; preview: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isStale = false;

    fetchReviews(itemId, userId, 1)
      .then((result) => {
        if (isStale) return;
        setReviews(result.data);
        setSummary(result.summary);
        setSubject(result.subject);
        setPage(1);
        setLastPage(result.meta.last_page);
        setLoadError(null);
      })
      .catch((e: unknown) => {
        if (!isStale) setLoadError(toApiError(e).message);
      })
      .finally(() => {
        if (!isStale) setIsLoading(false);
      });

    return () => {
      isStale = true;
    };
  }, [itemId, userId, reloadKey]);

  // Bebaskan memori pratinjau saat foto diganti atau halaman ditutup.
  useEffect(() => {
    if (!image) return;
    return () => URL.revokeObjectURL(image.preview);
  }, [image]);

  const reload = () => {
    setIsLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  };

  const loadMore = async () => {
    setIsLoading(true);
    try {
      const result = await fetchReviews(itemId, userId, page + 1);
      setReviews((prev) => {
        const shown = new Set(prev.map((r) => r.id));
        return [...prev, ...result.data.filter((r) => !shown.has(r.id))];
      });
      setSummary(result.summary);
      setPage(result.meta.current_page);
      setLastPage(result.meta.last_page);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Dikosongkan supaya file yang sama bisa dipilih lagi setelah dihapus.
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Ukuran foto maksimal 2 MB.');
      return;
    }
    setImage({ file, preview: URL.createObjectURL(file) });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rentalId) return;
    if (rating === 0) {
      toast.error('Pilih rating bintang terlebih dahulu!');
      return;
    }
    const isConfirmed = await confirmAction({
      title: `Terbitkan ulasan ${rating} bintang?`,
      description: 'Ulasan tampil untuk semua orang dan tidak bisa diubah atau dihapus.',
      confirmLabel: 'Ya, terbitkan',
    });
    if (!isConfirmed) return;

    const body = new FormData();
    body.set('rental_id', rentalId);
    body.set('rating', String(rating));
    body.set('comment', comment);
    if (image) body.set('image', image.file);

    setIsSubmitting(true);
    try {
      await api('/reviews', { method: 'POST', body });
      setRating(0);
      setHover(0);
      setComment('');
      setImage(null);
      toast.success('Ulasan berhasil diterbitkan!');
      // Muat ulang supaya rata-rata rating ikut dihitung ulang oleh server.
      reload();
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleHelpful = async (id: number) => {
    try {
      const result = await api<{ helpful: number }>(`/reviews/${id}/helpful`, { method: 'POST' });
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, helpful: result.helpful } : r))
      );
    } catch (e) {
      toast.error(toApiError(e).message);
    }
  };

  const replaceReview = (updated: Review) =>
    setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

  const averageRating = summary.average.toFixed(1);

  return (
    <div className="min-h-screen">
      <PageHeader
        title={subject ? `Ulasan untuk ${subject}` : "Ulasan"}
        actions={
          <Button href="/catalog" variant="outline" className="border-ink">
            Eksplorasi Katalog →
          </Button>
        }
      />

      <div className="page-container py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <Card className="flex justify-center p-6">
              <RatingBadge
                title={averageRating}
                subtitle={`Dari ${summary.total} ulasan terverifikasi`}
                rating={Number(averageRating)}
                theme="light"
              />
            </Card>

            <Card className="p-6">
              <h3 className="text-base font-bold text-ink mb-5 text-center">
                Beri Penilaian Transaksi
              </h3>

              {!rentalId ? (
                <p className="text-center text-xs leading-relaxed text-ink-muted">
                  Form ulasan terbuka dari transaksi sewa yang sudah selesai.
                </p>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="flex justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <motion.button
                        key={star}
                        type="button"
                        aria-label={`${star} bintang`}
                        whileHover={{ scale: 1.15 }}
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHover(star)}
                        onMouseLeave={() => setHover(rating)}
                      >
                        <Star
                          className={`h-8 w-8 transition-colors duration-200 ${
                            star <= (hover || rating)
                              ? 'fill-accent text-accent'
                              : 'fill-surface-muted text-hairline'
                          }`}
                        />
                      </motion.button>
                    ))}
                  </div>

                  <textarea
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Bagaimana akurasi spesifikasi alat dan ketepatan waktu COD?"
                    required
                    maxLength={1000}
                    className="w-full rounded-xl border border-hairline bg-canvas px-4 py-3 text-sm text-ink focus:bg-surface focus:border-ink outline-none resize-none transition-all"
                  />

                  <div>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleImageChange}
                    />
                    {!image ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex items-center justify-center gap-2 border border-dashed border-hairline bg-surface-subtle rounded-xl py-3 text-xs font-medium text-ink-muted hover:border-ink hover:text-ink transition"
                      >
                        <ImagePlus className="h-4 w-4" /> Lampirkan Foto Dokumentasi (Opsional)
                      </button>
                    ) : (
                      <div className="relative rounded-xl overflow-hidden border border-hairline group">
                        <img src={image.preview} alt="Preview" className="w-full h-32 object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                          <Button
                            variant="danger-solid"
                            size="icon"
                            type="button"
                            aria-label="Hapus foto"
                            onClick={() => setImage(null)}
                            className="rounded-full"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="w-full"
                  >
                    {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Terbitkan Ulasan'}
                  </Button>
                </form>
              )}
            </Card>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <AnimatePresence>
              {reviews.map((review) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={review.id}
                  className="rounded-2xl border border-hairline bg-surface p-6"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl border border-hairline bg-canvas flex items-center justify-center text-ink font-bold">
                        <User className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-ink">{review.user}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <RatingStars rating={review.rating} />
                          <span className="font-mono text-xs text-ink-subtle">{review.date}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-ink-muted leading-relaxed mb-4">{review.comment}</p>

                  {review.image && (
                    <div className="mb-4 rounded-xl overflow-hidden border border-surface-muted">
                      <img
                        src={review.image}
                        alt="Bukti"
                        className="w-full h-52 object-cover hover:scale-105 transition-transform duration-500 cursor-pointer"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-4 border-t border-surface-muted">
                    <button
                      onClick={() => toggleHelpful(review.id)}
                      className="flex items-center gap-1.5 font-mono text-xs font-medium text-ink-muted hover:text-accent-ink transition"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" /> Membantu ({review.helpful})
                    </button>
                  </div>

                  {review.ownerReply && (
                    <div className="mt-4 bg-canvas rounded-xl p-4 text-sm border border-hairline">
                      <span className="font-mono text-xs font-semibold text-forest mb-1 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" /> {' '}
                        {review.reviewerRole === 'penyewa' ? 'TANGGAPAN PEMILIK ALAT' : 'TANGGAPAN PENYEWA'}
                      </span>
                      <p className="text-ink-muted text-xs leading-relaxed mt-1">{review.ownerReply}</p>
                    </div>
                  )}

                  {review.canReply && <ReplyForm reviewId={review.id} onReplied={replaceReview} />}
                </motion.div>
              ))}
            </AnimatePresence>

            {isLoading && (
              <div className="flex justify-center py-10" role="status" aria-label="Memuat ulasan">
                <Loader2 className="h-6 w-6 animate-spin text-ink-subtle" />
              </div>
            )}

            {!isLoading && loadError && (
              <div className="rounded-2xl border border-dashed border-hairline bg-surface py-14 text-center">
                <p className="mb-4 text-sm font-medium text-ink-muted">{loadError}</p>
                <Button onClick={reload} variant="outline" size="sm">Coba Lagi</Button>
              </div>
            )}

            {!isLoading && !loadError && reviews.length === 0 && (
              <div className="rounded-2xl border border-dashed border-hairline bg-surface py-14 text-center">
                <p className="text-sm font-medium text-ink-muted">Belum ada ulasan.</p>
              </div>
            )}

            {!isLoading && !loadError && page < lastPage && (
              <div className="flex justify-center pt-2">
                <Button onClick={loadMore} variant="outline" size="sm">Muat Lebih Banyak</Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReplyForm({
  reviewId,
  onReplied,
}: {
  reviewId: number;
  onReplied: (review: Review) => void;
}) {
  const [reply, setReply] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const isConfirmed = await confirmAction({
      title: 'Kirim tanggapan?',
      description: 'Tanggapan hanya bisa dikirim sekali dan tidak bisa diubah.',
      confirmLabel: 'Ya, kirim',
    });
    if (!isConfirmed) return;
    setIsSending(true);
    try {
      const result = await api<{ data: Review }>(`/reviews/${reviewId}/reply`, {
        method: 'POST',
        body: { reply },
      });
      toast.success('Tanggapan terkirim');
      onReplied(result.data);
    } catch (err) {
      toast.error(toApiError(err).message);
      setIsSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
      <input
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder="Tulis tanggapan (hanya sekali)"
        aria-label="Tanggapan"
        required
        maxLength={1000}
        className="min-w-0 flex-1 rounded-xl border border-hairline bg-canvas px-4 py-2 text-sm text-ink outline-none transition-all focus:border-ink focus:bg-surface"
      />
      <Button type="submit" size="sm" disabled={isSending}>
        Kirim
      </Button>
    </form>
  );
}

export default function ReviewsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ReviewsContent />
    </Suspense>
  );
}
