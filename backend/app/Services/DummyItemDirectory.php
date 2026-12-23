<?php

namespace App\Services;

use App\Contracts\ItemDirectory;
use App\Data\ItemInfo;
use App\Models\User;

/** SEMENTARA: barang contoh untuk APP_ENV=local. Hapus setelah tabel barang (fitur 3) tersedia. */
class DummyItemDirectory implements ItemDirectory
{
    public const OWNER_EMAIL = 'pemilik@sewakit.test';

    private const ITEMS = [
        1 => ['ESP32 DevKit V1', 15_000, 50_000],
        2 => ['Kamera Mirrorless', 150_000, 500_000],
        3 => ['Multimeter Digital', 20_000, 75_000],
    ];

    public function find(int $itemId): ?ItemInfo
    {
        $item = self::ITEMS[$itemId] ?? null;
        $ownerId = User::where('email', self::OWNER_EMAIL)->value('id');

        return $item === null || $ownerId === null
            ? null
            : new ItemInfo($itemId, $ownerId, $item[0], $item[1], $item[2]);
    }
}
