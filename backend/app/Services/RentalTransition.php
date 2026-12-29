<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Exceptions\RentalConflictException;
use App\Models\Item;
use App\Models\Rental;
use Closure;
use Illuminate\Support\Facades\DB;

/** Satu-satunya jalan untuk mengubah status sewa. */
class RentalTransition
{
    public function __construct(private readonly WalletService $wallets) {}

    /**
     * @param  list<RentalStatus>  $allowedFrom
     * @param  Closure(Rental): array<string, mixed>  $changes  Menerima baris yang sudah terkunci. Lempar
     *                                                          RentalConflictException untuk membatalkan.
     */
    public function apply(int $rentalId, array $allowedFrom, Closure $changes): Rental
    {
        return DB::transaction(function () use ($rentalId, $allowedFrom, $changes): Rental {
            $rental = Rental::lockForUpdate()->findOrFail($rentalId);
            $from = $rental->status;

            if (! in_array($from, $allowedFrom, true)) {
                throw new RentalConflictException('Status sewa sudah berubah. Muat ulang halaman.');
            }

            $values = $changes($rental);
            // Usulan titik COD hanya berlaku di status tempat ia dibuat.
            $rental->update(($values['status'] ?? $from) === $from ? $values : [...$values, ...Rental::NO_COD_PROPOSAL]);
            if ($rental->status === RentalStatus::SELESAI && $from !== RentalStatus::SELESAI) {
                Item::whereKey($rental->item_id)->increment('completed_rentals');
            }
            // Di transaksi yang sama: sewa selesai dan saldo pemilik terisi, atau tidak keduanya.
            $this->wallets->credit($rental);
            RentalStatusChanged::dispatch($rental, $from);

            return $rental;
        });
    }
}
