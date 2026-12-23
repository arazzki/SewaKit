<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Foto kondisi barang. Disimpan di disk privat dan hanya bisa diunduh pihak yang terlibat. */
#[Fillable(['handover_checklist_id', 'path', 'original_name'])]
class HandoverPhoto extends Model
{
    public const DISK = 'local';

    /** @return BelongsTo<HandoverChecklist, $this> */
    public function checklist(): BelongsTo
    {
        return $this->belongsTo(HandoverChecklist::class, 'handover_checklist_id');
    }
}
