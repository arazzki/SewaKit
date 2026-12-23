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

    public const PAYMENT_HOURS = 2;

    public function __construct(private readonly RentalTransition $transition) {}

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

    public function approve(int $rentalId): Rental
    {
        return $this->transition->apply($rentalId, [RentalStatus::MENUNGGU_PERSETUJUAN], function (Rental $rental): array {
            // Dicek di sini karena scheduler bisa terlambat membatalkan.
            if ($rental->hold_expires_at <= now()) {
                throw new RentalConflictException('Batas 24 jam untuk menanggapi pengajuan sudah lewat.');
            }
            if ($rental->cod_at <= now()) {
                throw new RentalConflictException('Waktu COD pengajuan ini sudah lewat.');
            }

            return [
                'status' => RentalStatus::DISETUJUI_MENUNGGU_BAYAR,
                'payment_expires_at' => now()->addHours(self::PAYMENT_HOURS)->min($rental->cod_at),
            ];
        });
    }

    public function reject(int $rentalId, ?string $reason): Rental
    {
        return $this->transition->apply($rentalId, [RentalStatus::MENUNGGU_PERSETUJUAN], fn (): array => [
            'status' => RentalStatus::DITOLAK,
            'reject_reason' => $reason ?? 'Jadwal pemilik berhalangan.',
        ]);
    }

    /**
     * Dipanggil fitur 9 setelah pembayaran diterima. Aman dipanggil berulang.
     *
     * @throws RentalConflictException Pesanan sudah batal atau batas bayar lewat; uangnya harus dikembalikan.
     */
    public function markPaid(int $rentalId): Rental
    {
        try {
            return $this->transition->apply($rentalId, [RentalStatus::DISETUJUI_MENUNGGU_BAYAR], function (Rental $rental): array {
                if ($rental->payment_expires_at <= now()) {
                    throw new RentalConflictException('Batas waktu pembayaran sudah lewat.');
                }

                return ['status' => RentalStatus::SIAP_COD, 'paid_at' => now()];
            });
        } catch (RentalConflictException $e) {
            // Webhook yang sama bisa datang lebih dari sekali, bahkan bersamaan.
            $rental = Rental::findOrFail($rentalId);

            return $rental->paid_at !== null ? $rental : throw $e;
        }
    }
}
