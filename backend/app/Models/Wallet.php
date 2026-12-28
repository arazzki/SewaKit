<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * total_earned = balance + penarikan yang masih diproses + total_withdrawn.
 * Ubah saldo hanya lewat App\Services\WalletService.
 */
class Wallet extends Model
{
    protected $fillable = [
        'owner_id',
        'balance',
        'total_earned',
        'total_withdrawn',
        'bank_name',
        'account_number',
        'account_name',
    ];

    protected $casts = [
        'balance' => 'integer',
        'total_earned' => 'integer',
        'total_withdrawn' => 'integer',
    ];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function credits(): HasMany
    {
        return $this->hasMany(WalletCredit::class);
    }

    public function withdrawals(): HasMany
    {
        return $this->hasMany(Withdrawal::class);
    }
}
