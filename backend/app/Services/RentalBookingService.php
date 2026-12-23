<?php

namespace App\Services;

use App\Data\ItemInfo;
use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Fitur 7: pengajuan dan persetujuan sewa. */
class RentalBookingService
{
    public const HOLD_HOURS = 24;

    /** Tanggal memakai format Y-m-d. */
    public function request(
        User $renter,
        ItemInfo $item,
        string $startDate,
        string $endDate,
        CarbonImmutable $codAt,
        string $codLocation,
        string $purposeNote,
    ): Rental {
        $totalDays = (int) CarbonImmutable::parse($startDate)->diffInDays(CarbonImmutable::parse($endDate)) + 1;

        $create = function () use ($renter, $item, $startDate, $endDate, $totalDays, $codAt, $codLocation, $purposeNote): Rental {
            if (Rental::blocking()->overlapping($item->id, $startDate, $endDate)->exists()) {
                throw new RentalConflictException('Jadwal bentrok. Alat tidak tersedia pada tanggal tersebut.');
            }

            $rental = Rental::create([
                'item_id' => $item->id,
                'item_name' => $item->name,
                'owner_id' => $item->ownerId,
                'renter_id' => $renter->id,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'total_days' => $totalDays,
                'rental_cost' => $totalDays * $item->pricePerDay,
                'deposit_amount' => $item->depositAmount,
                'cod_location' => $codLocation,
                'cod_at' => $codAt->utc(),
                'purpose_note' => $purposeNote,
                'status' => RentalStatus::MENUNGGU_PERSETUJUAN,
                'hold_expires_at' => now()->addHours(self::HOLD_HOURS),
            ]);
            RentalStatusChanged::dispatch($rental, null);

            return $rental;
        };

        // Dikunci per barang supaya dua pengajuan bersamaan tidak sama-sama lolos cek bentrok.
        try {
            return Cache::lock("rental-item:{$item->id}", 10)->block(3, fn () => DB::transaction($create));
        } catch (LockTimeoutException) {
            throw new RentalConflictException('Barang sedang diproses pengguna lain. Coba lagi.');
        }
    }
}
