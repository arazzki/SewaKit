<?php

namespace App\Services;

/** Aturan deposit bertingkat. Angkanya angka awal, belum berdasarkan riset pengguna. */
class DepositPolicy
{
    /** Barang sampai nilai ini bawaannya tanpa deposit. */
    public const CHEAP_ITEM = 300_000;

    /** Sewa tanpa deposit yang belum berakhir per penyewa, termasuk pengajuan. */
    public const MAX_FREE_RENTALS = 2;

    private const CHEAP_PERCENT = 50;

    private const PERCENT = 20;

    /** Persentase nilai barang yang boleh dijadikan deposit. */
    public function percent(int $itemValue): int
    {
        return $itemValue <= self::CHEAP_ITEM ? self::CHEAP_PERCENT : self::PERCENT;
    }

    /** Dibulatkan ke bawah ke Rp1.000 terdekat. */
    public function maxDeposit(int $itemValue): int
    {
        return intdiv($itemValue * $this->percent($itemValue), 100_000) * 1000;
    }

    /**
     * Denda terbesar untuk satu sewa: sebesar deposit, atau sebesar nilai barang kalau tanpa deposit.
     * Barang lama tanpa deposit yang nilainya belum diisi tidak bisa didenda.
     */
    public function fineLimit(int $deposit, ?int $itemValue): int
    {
        return $deposit > 0 ? $deposit : (int) $itemValue;
    }
}
