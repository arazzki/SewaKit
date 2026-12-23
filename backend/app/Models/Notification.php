<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notification extends Model
{
    public const TYPE_TRANSAKSI = 'transaksi';

    public const TYPE_PENGINGAT = 'pengingat';

    public const TYPE_SISTEM = 'sistem';

    public const TYPES = [self::TYPE_TRANSAKSI, self::TYPE_PENGINGAT, self::TYPE_SISTEM];

    protected $fillable = ['user_id', 'rental_id', 'type', 'title', 'message', 'is_read', 'dedupe_key'];

    protected $attributes = ['is_read' => false];

    protected function casts(): array
    {
        return ['is_read' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
