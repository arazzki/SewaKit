<?php

namespace App\Services;

use App\Data\Settlement;
use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;

/** Fitur 8: pembatalan dan no-show. */
class RentalCancellationService
{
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
}
