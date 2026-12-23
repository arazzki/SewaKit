<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['handover_id', 'stage', 'filled_by_id', 'entries', 'general_note'])]
class HandoverChecklist extends Model
{
    /** Diisi penyewa saat menerima barang. */
    public const STAGE_PICKUP = 'pickup';

    /** Diisi pemilik saat barang dikembalikan. */
    public const STAGE_RETURN = 'return';

    public const CONDITIONS = ['BAIK', 'RUSAK', 'HILANG'];

    protected function casts(): array
    {
        return ['entries' => 'array'];
    }

    /** @return BelongsTo<Handover, $this> */
    public function handover(): BelongsTo
    {
        return $this->belongsTo(Handover::class);
    }

    /** @return BelongsTo<User, $this> */
    public function filledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'filled_by_id');
    }

    /** @return HasMany<HandoverPhoto, $this> */
    public function photos(): HasMany
    {
        return $this->hasMany(HandoverPhoto::class);
    }
}
