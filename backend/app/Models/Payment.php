<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    public const INVOICE_DURATION_SECONDS = 7200; // 2 jam
    public const INVOICE_DURATION_HOURS = 2;

    public const STATUS_PENDING = 'PENDING';
    public const STATUS_PAID = 'PAID';
    public const STATUS_EXPIRED = 'EXPIRED';
    public const STATUS_FAILED = 'FAILED';
    public const STATUS_REFUNDED = 'REFUNDED';

    protected $fillable = [
        'rental_id',
        'external_id',
        'xendit_invoice_id',
        'invoice_url',
        'rental_amount',
        'deposit_amount',
        'total_amount',
        'refunded_amount',
        'status',
        'expired_at',
        'paid_at',
        'xendit_payload',
    ];

    protected function casts(): array
    {
        return [
            'rental_id' => 'integer',
            'rental_amount' => 'integer',
            'deposit_amount' => 'integer',
            'total_amount' => 'integer',
            'refunded_amount' => 'integer',
            'expired_at' => 'datetime',
            'paid_at' => 'datetime',
            'xendit_payload' => 'array',
        ];
    }

    public static function calculateTotal(int $rentalAmount, int $depositAmount): int
    {
        return max(0, $rentalAmount) + max(0, $depositAmount);
    }

    public static function defaultExpiredAt(?CarbonInterface $baseTime = null): CarbonInterface
    {
        return ($baseTime ?? now())->copy()->addHours(self::INVOICE_DURATION_HOURS);
    }

    public function isExpiredNow(): bool
    {
        if ($this->status !== self::STATUS_PENDING || $this->expired_at === null) {
            return false;
        }

        return now()->greaterThanOrEqualTo($this->expired_at);
    }
}