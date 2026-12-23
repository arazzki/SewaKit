<?php

namespace App\Services;

use App\Contracts\ItemDirectory;
use App\Data\ItemInfo;
use App\Models\User;

/** SEMENTARA: barang contoh untuk APP_ENV=local. Hapus setelah tabel barang (fitur 3) tersedia. */
class DummyItemDirectory implements ItemDirectory
{
    public const OWNER_EMAIL = 'pemilik@sewakit.test';

    /** Urutan dan harganya sama dengan DUMMY_ITEMS di frontend/src/data/dummyItems.ts. */
    private const ITEMS = [
        1 => ['Rigol DS1054Z Digital Oscilloscope (50 MHz, 4 Ch)', 45_000, 150_000],
        2 => ['ESP32 DevKit V1 + Base Shield IoT', 5_000, 50_000],
        3 => ['Kamera Mirrorless Sony Alpha A6400 + Lensa 16-50mm', 75_000, 1_500_000],
        4 => ['Arduino Uno R3 Starter Kit Lengkap', 10_000, 100_000],
        5 => ['Raspberry Pi 4 Model B (4 GB RAM)', 20_000, 300_000],
        6 => ['Multimeter Digital True-RMS Auto-Range', 7_000, 75_000],
        7 => ['HT Dual-Band Baofeng UV-5R (Sepasang)', 25_000, 250_000],
        8 => ['Tripod Fluid-Head Aluminium 160 cm', 10_000, 100_000],
        9 => ['Pen Drawing Tablet Grafis 10×6 Inci', 15_000, 200_000],
        10 => ['Proyektor Portabel Full HD 3.000 Lumen', 40_000, 500_000],
        11 => ['Kalkulator Scientific Casio ClassWiz 552 Fungsi', 3_000, 50_000],
        12 => ['Jas Laboratorium Lengan Panjang + Kacamata Safety', 5_000, 75_000],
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
