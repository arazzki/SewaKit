<?php

namespace App\Data;

/** Data barang minimum yang dibutuhkan untuk mengajukan sewa. Harga dalam rupiah. */
final readonly class ItemInfo
{
    public function __construct(
        public int $id,
        public int $ownerId,
        public string $name,
        public int $pricePerDay,
        public int $depositAmount,
    ) {}
}
