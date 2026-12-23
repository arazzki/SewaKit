<?php

namespace App\Contracts;

use App\Data\ScheduleSlot;
use App\Models\Item;
use Carbon\CarbonImmutable;

/**
 * Jembatan ke jadwal sewa (Fitur 7: Pengajuan dan Persetujuan Sewa).
 *
 * Katalog hanya perlu tahu tanggal mana yang sudah disewa atau sedang ditahan.
 * Setelah tabel sewa tersedia, buat implementasi yang membaca tabel tersebut,
 * lalu ganti binding-nya di CatalogServiceProvider. Kode katalog tidak berubah.
 */
interface ItemSchedule
{
    /**
     * Tanggal terisi untuk satu barang, dari $from sampai $to (inklusif).
     *
     * @return list<ScheduleSlot>
     */
    public function slotsFor(Item $item, CarbonImmutable $from, CarbonImmutable $to): array;

    /**
     * Id barang yang punya minimal satu tanggal terisi dalam rentang ini.
     *
     * @return list<int>
     */
    public function busyItemIds(CarbonImmutable $from, CarbonImmutable $to): array;
}
