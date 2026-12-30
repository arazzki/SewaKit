<?php

namespace App\Services;

use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\Rental;

/** Aturan denda fitur 10. Totalnya dibatasi sebesar fine_limit di Handover::fine(). */
class FinePolicy
{
    /** Bagian batas denda yang dikenakan untuk kondisi terburuk yang baru muncul selama disewa. */
    private const DAMAGE_RATE = ['BAIK' => 0.0, 'RUSAK' => 0.5, 'HILANG' => 1.0];

    /** Satu hari harga sewa untuk tiap hari terlambat. */
    public function late(?Rental $rental, int $lateDays): int
    {
        return $rental === null ? 0 : $lateDays * intdiv($rental->rental_cost, $rental->total_days);
    }

    public function damage(Handover $handover): int
    {
        $before = $this->conditions($handover->pickupChecklist()->first());
        $worst = 0.0;

        foreach ($this->conditions($handover->returnChecklist()->first()) as $componentId => $condition) {
            $rate = self::DAMAGE_RATE[$condition];
            // Kerusakan yang sudah dicatat saat barang diambil bukan tanggungan penyewa.
            if ($rate > self::DAMAGE_RATE[$before[$componentId] ?? 'BAIK']) {
                $worst = max($worst, $rate);
            }
        }

        return (int) round($handover->fine_limit * $worst);
    }

    /** @return array<string, string> kondisi per kelengkapan */
    private function conditions(?HandoverChecklist $checklist): array
    {
        return array_column($checklist->entries ?? [], 'condition', 'component_id');
    }
}
