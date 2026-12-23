<?php

namespace App\Services;

use App\Data\Settlement;
use App\Models\Rental;
use Carbon\CarbonInterface;

/** Aturan pengembalian dana. Refund + kompensasi selalu sama dengan uang yang sudah dibayar. */
class RefundPolicy
{
    /** Penyewa yang batal kurang dari ini sebelum COD kehilangan sebagian biaya sewa. */
    public const LATE_CANCEL_HOURS = 12;

    public const LATE_CANCEL_RATE = 0.5;

    public function forCancellation(Rental $rental, string $cancelledBy, CarbonInterface $at): Settlement
    {
        if ($rental->paid_at === null) {
            return new Settlement(0, 0);
        }

        $isLate = $at > $rental->cod_at->subHours(self::LATE_CANCEL_HOURS);

        return $this->settle($rental, $cancelledBy === Rental::RENTER && $isLate
            ? (int) round($rental->rental_cost * self::LATE_CANCEL_RATE)
            : 0);
    }

    /** Hanya untuk sewa yang sudah lunas. */
    public function forNoShow(Rental $rental, string $absentParty): Settlement
    {
        return $this->settle($rental, $absentParty === Rental::RENTER ? $rental->rental_cost : 0);
    }

    private function settle(Rental $rental, int $ownerCompensation): Settlement
    {
        return new Settlement(
            $rental->rental_cost + $rental->deposit_amount - $ownerCompensation,
            $ownerCompensation,
        );
    }
}
