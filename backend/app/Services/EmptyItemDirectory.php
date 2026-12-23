<?php

namespace App\Services;

use App\Contracts\ItemDirectory;
use App\Data\ItemInfo;

/** Dipakai selama tabel barang belum ada: tidak ada barang, jadi pengajuan selalu ditolak. */
class EmptyItemDirectory implements ItemDirectory
{
    public function find(int $itemId): ?ItemInfo
    {
        return null;
    }
}
