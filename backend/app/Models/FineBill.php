<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Tagihan denda untuk sewa tanpa deposit. Diubah lewat App\Services\FineBillService.
 * Tagihannya tidak kedaluwarsa; hanya tautan Xendit-nya yang kedaluwarsa dan bisa dibuat ulang.
 */
class FineBill extends Model
{
    public const STATUS_UNPAID = 'UNPAID';

    public const STATUS_PAID = 'PAID';

    /** Dihapus Admin dengan alasan tertulis. */
    public const STATUS_WAIVED = 'WAIVED';

    protected $guarded = ['id'];

    protected $attributes = ['status' => self::STATUS_UNPAID];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'xendit_payload' => 'array',
            'paid_at' => 'datetime',
            'waived_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Rental, $this> */
    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }

    /** @param  Builder<FineBill>  $query */
    public function scopeUnpaid(Builder $query): void
    {
        // Lengkap dengan nama tabelnya, karena tabel rentals juga punya kolom status.
        $query->where($query->qualifyColumn('status'), self::STATUS_UNPAID);
    }

    /** @param  Builder<FineBill>  $query */
    public function scopeOwedBy(Builder $query, int $renterId): void
    {
        $query->whereRelation('rental', 'renter_id', $renterId);
    }
}
