<?php

namespace App\Contracts;

use App\Data\ItemInfo;

/**
 * Jembatan ke data barang (fitur 3).
 *
 * Setelah tabel barang tersedia, buat implementasi yang membaca tabel tersebut
 * lalu ganti binding-nya di AppServiceProvider. Kode lain tidak perlu berubah.
 */
interface ItemDirectory
{
    /** Null jika barang tidak ada atau tidak sedang disewakan. */
    public function find(int $itemId): ?ItemInfo;
}
