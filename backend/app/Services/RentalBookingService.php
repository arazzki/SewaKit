<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Exceptions\RentalConflictException;
use App\Models\FineBill;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Fitur 7: pengajuan dan persetujuan sewa. */
class RentalBookingService
{
    public const HOLD_HOURS = 24;

    public const PAYMENT_HOURS = 2;

    private const ITEM_BUSY = 'Barang sedang diproses pengguna lain. Coba lagi.';

    public function __construct(
        private readonly RentalTransition $transition,
        private readonly RentalItemSchedule $schedule,
        private readonly HandoverService $handovers,
        private readonly DepositPolicy $deposits,
    ) {}

    /** Tanggal memakai format Y-m-d. */
    public function request(
        User $renter,
        Item $item,
        string $startDate,
        string $endDate,
        CarbonImmutable $codAt,
        string $codLocation,
        string $purposeNote,
    ): Rental {
        $totalDays = (int) CarbonImmutable::parse($startDate)->diffInDays(CarbonImmutable::parse($endDate)) + 1;

        $create = function () use ($renter, $item, $startDate, $endDate, $totalDays, $codAt, $codLocation, $purposeNote): Rental {
            // Dikunci supaya pengajuan bersamaan dari akun yang sama dicek satu per satu.
            User::lockForUpdate()->findOrFail($renter->id);
            if (FineBill::unpaid()->owedBy($renter->id)->exists()) {
                throw new RentalConflictException('Lunasi dulu tagihan denda Anda di halaman Deposit & Klaim.');
            }
            if ($item->deposit === 0) {
                $this->ensureBelowFreeLimit($renter);
            }
            if ($this->schedule->fullPeriods($item, $startDate, $endDate) !== []) {
                throw new RentalConflictException('Jadwal bentrok. Alat tidak tersedia pada tanggal tersebut.');
            }

            $rental = Rental::create([
                'item_id' => $item->id,
                'item_name' => $item->name,
                'owner_id' => $item->owner_id,
                'renter_id' => $renter->id,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'total_days' => $totalDays,
                'rental_cost' => $totalDays * $item->price_per_day,
                'deposit_amount' => $item->deposit,
                'fine_limit' => $this->deposits->fineLimit($item->deposit, $item->item_value),
                'cod_location' => $codLocation,
                'cod_at' => $codAt->utc(),
                'purpose_note' => $purposeNote,
                'status' => RentalStatus::MENUNGGU_PERSETUJUAN,
                'hold_expires_at' => now()->addHours(self::HOLD_HOURS),
            ]);
            RentalStatusChanged::dispatch($rental, null);

            return $rental;
        };

        try {
            return $this->withItemLock($item->id, fn () => DB::transaction($create));
        } catch (LockTimeoutException) {
            throw new RentalConflictException(self::ITEM_BUSY);
        }
    }

    private function ensureBelowFreeLimit(User $renter): void
    {
        $ongoing = Rental::ongoing()->where('renter_id', $renter->id)->where('deposit_amount', 0)->count();
        if ($ongoing >= DepositPolicy::MAX_FREE_RENTALS) {
            throw new RentalConflictException('Anda sudah punya '.DepositPolicy::MAX_FREE_RENTALS.' sewa tanpa deposit yang belum berakhir. Selesaikan salah satunya dulu.');
        }
    }

    /** @param  (Closure(Rental): array{cod_location: string, cod_at: CarbonImmutable})|null  $newCod  Titik COD yang disepakati, kalau berubah. */
    public function approve(int $rentalId, ?Closure $newCod = null): Rental
    {
        $approve = fn () => $this->transition->apply($rentalId, [RentalStatus::MENUNGGU_PERSETUJUAN], function (Rental $rental) use ($newCod): array {
            // Dicek di sini karena scheduler bisa terlambat membatalkan.
            if ($rental->hold_expires_at <= now()) {
                throw new RentalConflictException('Batas 24 jam untuk menanggapi pengajuan sudah lewat.');
            }
            if (FineBill::unpaid()->owedBy($rental->renter_id)->exists()) {
                throw new RentalConflictException('Penyewa masih punya tagihan denda yang belum lunas.');
            }
            $cod = $newCod === null ? [] : $newCod($rental);
            $codAt = $cod['cod_at'] ?? $rental->cod_at;
            if ($codAt <= now()) {
                throw new RentalConflictException('Waktu COD pengajuan ini sudah lewat.');
            }

            return [
                ...$cod,
                'status' => RentalStatus::DISETUJUI_MENUNGGU_BAYAR,
                'payment_expires_at' => now()->addHours(self::PAYMENT_HOURS)->min($codAt),
            ];
        });

        try {
            return $this->withItemLock($this->itemIdOf($rentalId), $approve);
        } catch (LockTimeoutException) {
            throw new RentalConflictException(self::ITEM_BUSY);
        }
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
     * @throws LockTimeoutException Barang sedang diproses; coba lagi, jangan kembalikan uangnya.
     */
    public function markPaid(int $rentalId): Rental
    {
        try {
            return $this->withItemLock($this->itemIdOf($rentalId), fn () => $this->transition->apply($rentalId, [RentalStatus::DISETUJUI_MENUNGGU_BAYAR], function (Rental $rental): array {
                if ($rental->payment_expires_at <= now()) {
                    throw new RentalConflictException('Batas waktu pembayaran sudah lewat.');
                }

                $this->openHandover($rental);

                return ['status' => RentalStatus::SIAP_COD, 'paid_at' => now()];
            }));
        } catch (RentalConflictException $e) {
            // Webhook yang sama bisa datang lebih dari sekali, bahkan bersamaan.
            $rental = Rental::findOrFail($rentalId);

            return $rental->paid_at !== null ? $rental : throw $e;
        }
    }

    /** Dipanggil di dalam transaksi pelunasan: sewa lunas selalu punya serah terima (fitur 6). */
    private function openHandover(Rental $rental): void
    {
        $this->handovers->open(
            rentalId: $rental->id,
            owner: $rental->owner,
            renter: $rental->renter,
            itemName: $rental->item_name,
            startDate: $rental->start_date->toImmutable(),
            endDate: $rental->end_date->toImmutable(),
            codLocation: $rental->cod_location,
            depositAmount: $rental->deposit_amount,
            fineLimit: $rental->fine_limit,
            // Barangnya mungkin sudah dihapus pemilik; riwayat sewa tidak ikut hilang.
            itemId: Item::whereKey($rental->item_id)->value('id'),
            codTime: HandoverService::codTime($rental->cod_at),
        );
    }

    /**
     * Semua yang membuat atau memperpanjang penahanan jadwal harus lewat sini, supaya
     * unit terakhir barang yang sama tidak diambil dua sewa bersamaan.
     */
    private function withItemLock(int $itemId, Closure $callback): Rental
    {
        return Cache::lock("rental-item:{$itemId}", 10)->block(3, $callback);
    }

    private function itemIdOf(int $rentalId): int
    {
        return Rental::findOrFail($rentalId)->item_id;
    }
}
