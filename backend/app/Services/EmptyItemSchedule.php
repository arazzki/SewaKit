<?php

namespace App\Services;

use App\Contracts\ItemSchedule;
use App\Models\Item;
use Carbon\CarbonImmutable;

/** Dipakai selama tabel sewa belum ada: semua tanggal dianggap kosong. */
class EmptyItemSchedule implements ItemSchedule
{
    public function slotsFor(Item $item, CarbonImmutable $from, CarbonImmutable $to): array
    {
        return [];
    }

    public function busyItemIds(CarbonImmutable $from, CarbonImmutable $to): array
    {
        return [];
    }
}
