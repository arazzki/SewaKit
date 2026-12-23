<?php

namespace App\Services;

use App\Data\Settlement;
use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/** Fitur 8: pembatalan dan no-show. */
class RentalCancellationService
{
    /** Lama menunggu di titik COD sebelum boleh melapor. */
    public const NO_SHOW_WAIT_MINUTES = 30;

    private const CANCELLABLE = [
        RentalStatus::MENUNGGU_PERSETUJUAN,
        RentalStatus::DISETUJUI_MENUNGGU_BAYAR,
        RentalStatus::SIAP_COD,
    ];

    public function __construct(
        private readonly RentalTransition $transition,
        private readonly RefundPolicy $refunds,
    ) {}

    /** $actor harus penyewa atau pemilik sewa ini. */
    public function cancel(int $rentalId, User $actor, ?string $reason): Rental
    {
        return $this->transition->apply($rentalId, self::CANCELLABLE, function (Rental $rental) use ($actor, $reason): array {
            $settlement = $this->preview($rental, $actor);

            return [
                'status' => RentalStatus::DIBATALKAN_MANUAL,
                'cancelled_by' => $rental->partyOf($actor),
                'cancel_reason' => $reason,
                'cancelled_at' => now(),
                'refund_amount' => $settlement->refundAmount,
                'owner_compensation' => $settlement->ownerCompensation,
            ];
        });
    }

    /** Pembagian uang jika $actor membatalkan sekarang. */
    public function preview(Rental $rental, User $actor): Settlement
    {
        if (! in_array($rental->status, self::CANCELLABLE, true)) {
            throw new RentalConflictException('Sewa ini tidak bisa dibatalkan lagi.');
        }

        $party = $rental->partyOf($actor);

        if ($party === Rental::OWNER && $rental->status === RentalStatus::MENUNGGU_PERSETUJUAN) {
            throw new RentalConflictException('Pengajuan ini belum disetujui. Gunakan penolakan, bukan pembatalan.');
        }

        // Kalau tidak, pihak yang tidak datang bisa membatalkan untuk menghindari aturan no-show.
        if ($rental->status === RentalStatus::SIAP_COD && $rental->cod_at <= now()) {
            throw new RentalConflictException('Waktu COD sudah lewat. Gunakan laporan no-show.');
        }

        return $this->refunds->forCancellation($rental, $party, now());
    }

    /** Pihak yang absen selalu lawan dari pelapor. $reporter harus penyewa atau pemilik sewa ini. */
    public function reportNoShow(int $rentalId, User $reporter, UploadedFile $photo, ?string $notes): Rental
    {
        // Disk privat: foto ini bukti, bukan konten publik.
        $path = $photo->store('no-show', 'local')
            ?: throw new RuntimeException('Foto no-show gagal disimpan.');

        try {
            return $this->transition->apply($rentalId, [RentalStatus::SIAP_COD], function (Rental $rental) use ($reporter, $path, $notes): array {
                if ($rental->cod_at->addMinutes(self::NO_SHOW_WAIT_MINUTES) > now()) {
                    throw new RentalConflictException('No-show baru bisa dilaporkan 30 menit setelah waktu COD.');
                }

                $absent = $rental->partyOf($reporter) === Rental::OWNER ? Rental::RENTER : Rental::OWNER;
                $settlement = $this->refunds->forNoShow($rental, $absent);

                return [
                    'status' => RentalStatus::BATAL_NO_SHOW,
                    'no_show_party' => $absent,
                    'no_show_photo_path' => $path,
                    'cancelled_by' => Rental::SYSTEM,
                    'cancel_reason' => $notes,
                    'cancelled_at' => now(),
                    'refund_amount' => $settlement->refundAmount,
                    'owner_compensation' => $settlement->ownerCompensation,
                ];
            });
        } catch (RentalConflictException $e) {
            Storage::disk('local')->delete($path);

            throw $e;
        }
    }

    /** Batalkan semua sewa yang batas waktunya lewat. Mengembalikan jumlah yang dibatalkan. */
    public function cancelExpired(): int
    {
        return $this->expire(RentalStatus::MENUNGGU_PERSETUJUAN, 'hold_expires_at', 'Pemilik tidak merespons dalam 24 jam.')
            + $this->expire(RentalStatus::DISETUJUI_MENUNGGU_BAYAR, 'payment_expires_at', 'Batas waktu pembayaran terlewati.');
    }

    private function expire(RentalStatus $status, string $deadline, string $reason): int
    {
        $cancelled = 0;

        foreach (Rental::where('status', $status)->where($deadline, '<=', now())->pluck('id') as $id) {
            try {
                $this->transition->apply($id, [$status], fn (): array => [
                    'status' => RentalStatus::BATAL_OTOMATIS_SISTEM,
                    'cancelled_by' => Rental::SYSTEM,
                    'cancel_reason' => $reason,
                    'cancelled_at' => now(),
                    'refund_amount' => 0,
                    'owner_compensation' => 0,
                ]);
                $cancelled++;
            } catch (RentalConflictException) {
                // Baru saja dibayar, ditanggapi, atau dibatalkan pengguna.
            } catch (Throwable $e) {
                // Satu sewa bermasalah tidak boleh menahan yang lain.
                report($e);
            }
        }

        return $cancelled;
    }
}
