<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Bagian pemilik dari satu sewa. Dibuat lewat App\Services\WalletService. */
#[Fillable(['wallet_id', 'rental_id', 'type', 'amount'])]
class WalletCredit extends Model
{
    public const TYPE_RENT = 'RENT';

    public const TYPE_FINE = 'FINE';

    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }

    /** @return BelongsTo<Wallet, $this> */
    public function wallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class);
    }

    /** @return BelongsTo<Rental, $this> */
    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }
}
