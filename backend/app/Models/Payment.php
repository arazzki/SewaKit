<?php

namespace App\Models;

use App\Enums\RentalStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Satu tagihan Xendit untuk satu sewa. */
class Payment extends Model
{
    public const STATUS_PENDING = 'PENDING';

    public const STATUS_PAID = 'PAID';

    public const STATUS_EXPIRED = 'EXPIRED';

    /** Tagihan gagal dibuat di Xendit. */
    public const STATUS_FAILED = 'FAILED';

    /** Seluruh uangnya sudah dikembalikan. */
    public const STATUS_REFUNDED = 'REFUNDED';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'rental_amount' => 'integer',
            'deposit_amount' => 'integer',
            'total_amount' => 'integer',
            'refunded_amount' => 'integer',
            'expired_at' => 'datetime',
            'paid_at' => 'datetime',
            'xendit_payload' => 'array',
        ];
    }

    /** @return BelongsTo<Rental, $this> */
    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }

    /** Uang yang harus dikembalikan ke penyewa menurut keadaan sewa sekarang. */
    public function refundDue(): int
    {
        if (! in_array($this->status, [self::STATUS_PAID, self::STATUS_REFUNDED], true)) {
            return 0;
        }

        // Uangnya masuk setelah sewa batal atau batas bayar lewat, jadi sewanya tidak pernah lunas.
        if ($this->rental->paid_at === null) {
            return $this->rental->isPayable() ? 0 : $this->total_amount;
        }

        return in_array($this->rental->status, RentalStatus::CANCELLED, true)
            ? (int) $this->rental->refund_amount
            : 0;
    }
}
