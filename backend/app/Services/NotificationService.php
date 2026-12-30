<?php

namespace App\Services;

use App\Mail\NotificationMail;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Pintu tunggal untuk membuat notifikasi. Fitur lain cukup memanggil, misalnya:
 *
 *   app(NotificationService::class)->rentalApproved($penyewa, 'ESP32', $rentalId);
 *
 * Panggil setelah transaksi database selesai supaya email tidak terkirim
 * untuk perubahan yang akhirnya dibatalkan.
 */
class NotificationService
{
    public const TIMEZONE = 'Asia/Jakarta';

    /**
     * Jika $dedupeKey sudah pernah dipakai, notifikasi lama dikembalikan
     * dan tidak ada email baru yang dikirim.
     */
    public function send(
        User $user,
        string $type,
        string $title,
        string $message,
        ?int $rentalId = null,
        bool $email = true,
        ?string $dedupeKey = null,
    ): Notification {
        $data = [
            'user_id' => $user->id,
            'rental_id' => $rentalId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
        ];

        $notification = $dedupeKey === null
            ? Notification::create($data)
            : Notification::createOrFirst(['dedupe_key' => $dedupeKey], $data);

        if ($email && $notification->wasRecentlyCreated) {
            $this->sendEmail($user, $notification);
        }

        return $notification;
    }

    // Fitur 7: pengajuan & persetujuan

    public function rentalRequested(User $owner, string $renterName, string $itemName, int $rentalId): Notification
    {
        return $this->send($owner, Notification::TYPE_TRANSAKSI, 'Pengajuan Sewa Baru',
            "{$renterName} mengajukan sewa {$itemName}. Tanggapi dalam 24 jam sebelum pengajuan batal otomatis.", $rentalId);
    }

    public function rentalApproved(User $renter, string $itemName, int $rentalId): Notification
    {
        return $this->send($renter, Notification::TYPE_TRANSAKSI, 'Pengajuan Disetujui',
            "Pengajuan sewa {$itemName} disetujui. Selesaikan pembayaran dalam 2 jam.", $rentalId);
    }

    public function rentalRejected(User $renter, string $itemName, int $rentalId, ?string $reason = null): Notification
    {
        return $this->send($renter, Notification::TYPE_TRANSAKSI, 'Pengajuan Ditolak',
            "Pengajuan sewa {$itemName} ditolak pemilik.".($reason ? " Alasan: {$reason}" : ''), $rentalId);
    }

    public function codProposed(User $user, string $proposerName, Rental $rental): Notification
    {
        $note = $rental->cod_proposal_note ? " Pesan: {$rental->cod_proposal_note}" : '';

        return $this->send($user, Notification::TYPE_TRANSAKSI, 'Usulan Titik COD',
            "{$proposerName} mengusulkan COD {$rental->item_name} di {$rental->cod_proposed_location} pukul ".HandoverService::codTime($rental->cod_proposed_at).". Titik COD lama berlaku sampai Anda setuju.{$note}", $rental->id);
    }

    public function codProposalAccepted(User $user, string $accepterName, Rental $rental): Notification
    {
        return $this->send($user, Notification::TYPE_TRANSAKSI, 'Titik COD Disepakati',
            "{$accepterName} setuju. COD {$rental->item_name} sekarang di {$rental->cod_location} pukul ".HandoverService::codTime($rental->cod_at).'.', $rental->id);
    }

    public function codProposalDeclined(User $user, string $declinerName, Rental $rental): Notification
    {
        return $this->send($user, Notification::TYPE_TRANSAKSI, 'Usulan Titik COD Ditolak',
            "{$declinerName} menolak usulan Anda. COD {$rental->item_name} tetap di {$rental->cod_location} pukul ".HandoverService::codTime($rental->cod_at).'.', $rental->id);
    }

    // Fitur 8: pembatalan

    public function rentalCancelled(User $user, string $itemName, int $rentalId, ?string $reason = null): Notification
    {
        return $this->send($user, Notification::TYPE_TRANSAKSI, 'Sewa Dibatalkan',
            "Sewa {$itemName} dibatalkan.".($reason ? " Alasan: {$reason}" : ''), $rentalId);
    }

    // Fitur 8: laporan tidak hadir

    public function noShowReported(User $accused, string $itemName, int $rentalId): Notification
    {
        return $this->send($accused, Notification::TYPE_TRANSAKSI, 'Anda Dilaporkan Tidak Hadir',
            "Anda dilaporkan tidak datang saat COD {$itemName}. Kalau tidak benar, bantah di halaman pesanan dalam 24 jam.", $rentalId);
    }

    public function noShowUnderReview(User $user, string $itemName, int $rentalId): Notification
    {
        return $this->send($user, Notification::TYPE_TRANSAKSI, 'COD Diperiksa Admin',
            "Admin sedang memeriksa COD {$itemName}. Uang ditahan sampai ada keputusan.", $rentalId);
    }

    // Fitur 9: pembayaran. Aman dipanggil berulang karena webhook bisa terkirim lebih dari sekali.

    public function paymentReceived(User $user, string $itemName, int $rentalId): Notification
    {
        return $this->send($user, Notification::TYPE_TRANSAKSI, 'Pembayaran Diterima',
            "Pembayaran sewa {$itemName} telah diterima. Kontak untuk janjian COD kini terbuka.", $rentalId,
            dedupeKey: "payment-received:{$rentalId}:{$user->id}");
    }

    public function refundedManually(User $renter, int $amount, string $itemName, int $rentalId, string $note): Notification
    {
        return $this->send($renter, Notification::TYPE_TRANSAKSI, 'Dana Dikembalikan',
            "Admin mengembalikan {$this->formatRupiah($amount)} untuk sewa {$itemName}. Keterangan: {$note}", $rentalId);
    }

    // Fitur 4: penarikan saldo

    public function withdrawalApproved(User $owner, int $amount, string $bankName): Notification
    {
        return $this->send($owner, Notification::TYPE_TRANSAKSI, 'Penarikan Dana Berhasil',
            "Penarikan {$this->formatRupiah($amount)} sudah ditransfer ke rekening {$bankName} Anda.");
    }

    public function withdrawalRejected(User $owner, int $amount, string $reason): Notification
    {
        return $this->send($owner, Notification::TYPE_TRANSAKSI, 'Penarikan Dana Ditolak',
            "Penarikan {$this->formatRupiah($amount)} ditolak dan uangnya kembali ke saldo Anda. Alasan: {$reason}");
    }

    // Fitur 11 & 12

    public function reviewReceived(User $reviewee, string $reviewerName, int $rating, int $rentalId): Notification
    {
        return $this->send($reviewee, Notification::TYPE_TRANSAKSI, 'Ulasan Baru',
            "{$reviewerName} memberi Anda {$rating} bintang.", $rentalId, email: false);
    }

    public function returnReminder(User $renter, string $itemName, int $rentalId, CarbonInterface $endDate): Notification
    {
        return $this->send($renter, Notification::TYPE_PENGINGAT, 'Pengingat Jatuh Tempo (H-1)',
            "Masa sewa {$itemName} berakhir besok, {$this->formatDate($endDate)}. Siapkan pengembalian di titik COD.",
            $rentalId, dedupeKey: "return-reminder:{$rentalId}:{$endDate->toDateString()}");
    }

    public function overdue(User $user, string $itemName, int $rentalId, CarbonInterface $endDate): Notification
    {
        return $this->send($user, Notification::TYPE_PENGINGAT, 'Pengembalian Terlambat',
            "Sewa {$itemName} seharusnya dikembalikan pada {$this->formatDate($endDate)}. Denda keterlambatan dapat dikenakan.",
            $rentalId, dedupeKey: "overdue:{$rentalId}:{$endDate->toDateString()}:{$user->id}");
    }

    // Fitur 10: tagihan denda sewa tanpa deposit

    public function fineBilled(Rental $rental, int $amount): Notification
    {
        return $this->send($rental->renter, Notification::TYPE_TRANSAKSI, 'Tagihan Denda',
            "Denda sewa {$rental->item_name} sebesar {$this->formatRupiah($amount)}. Bayar di halaman Deposit & Klaim. Sebelum lunas, Anda tidak bisa mengajukan sewa baru.", $rental->id);
    }

    public function finePaid(Rental $rental, int $amount): Notification
    {
        return $this->send($rental->owner, Notification::TYPE_TRANSAKSI, 'Denda Dibayar',
            "{$rental->renter->name} sudah membayar denda {$rental->item_name}. {$this->formatRupiah($amount)} masuk ke saldo Anda.", $rental->id);
    }

    public function fineWaived(Rental $rental, int $amount, string $reason): void
    {
        foreach ([$rental->renter, $rental->owner] as $user) {
            $this->send($user, Notification::TYPE_TRANSAKSI, 'Tagihan Denda Dihapus',
                "Admin menghapus tagihan denda {$rental->item_name} sebesar {$this->formatRupiah($amount)}. Alasan: {$reason}", $rental->id);
        }
    }

    // Fitur 1: blokir akun

    public function accountBlocked(User $user, string $reason): Notification
    {
        return $this->send($user, Notification::TYPE_SISTEM, 'Akun Diblokir',
            "Akun Anda diblokir admin, jadi Anda tidak bisa masuk dan barang Anda tidak tampil di katalog. Alasan: {$reason}");
    }

    public function accountUnblocked(User $user): Notification
    {
        return $this->send($user, Notification::TYPE_SISTEM, 'Blokir Akun Dibuka',
            'Akun Anda sudah bisa dipakai lagi. Silakan masuk seperti biasa.');
    }

    private function formatRupiah(int $amount): string
    {
        return 'Rp'.number_format($amount, 0, ',', '.');
    }

    private function formatDate(CarbonInterface $date): string
    {
        return $date->locale('id')->translatedFormat('j F Y');
    }

    /** Gagal kirim email tidak boleh menggagalkan proses utama (misalnya pembayaran). */
    private function sendEmail(User $user, Notification $notification): void
    {
        try {
            Mail::to($user)->send(new NotificationMail($user, $notification));
        } catch (Throwable $e) {
            Log::error('Email notifikasi gagal dikirim.', [
                'notification_id' => $notification->id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
