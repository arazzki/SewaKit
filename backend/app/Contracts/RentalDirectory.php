<?php

namespace App\Contracts;

use App\Data\RentalInfo;
use Carbon\CarbonImmutable;

/**
 * Jembatan ke data sewa (fitur 6 & 7).
 *
 * Setelah tabel sewa tersedia, buat implementasi yang membaca tabel tersebut
 * lalu ganti binding-nya di AppServiceProvider. Kode lain tidak perlu berubah.
 */
interface RentalDirectory
{
    public function find(int $rentalId): ?RentalInfo;

    /**
     * Sewa yang sedang berjalan dan berakhir tepat pada tanggal ini.
     *
     * @return iterable<RentalInfo>
     */
    public function activeEndingOn(CarbonImmutable $date): iterable;

    /**
     * Sewa yang belum dikembalikan dan berakhir sebelum tanggal ini.
     *
     * @return iterable<RentalInfo>
     */
    public function activeEndedBefore(CarbonImmutable $date): iterable;
}
