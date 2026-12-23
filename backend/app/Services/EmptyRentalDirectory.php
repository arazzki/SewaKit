<?php

namespace App\Services;

use App\Contracts\RentalDirectory;
use App\Data\RentalInfo;
use Carbon\CarbonImmutable;

/** Dipakai selama tabel sewa belum ada: tidak ada sewa, jadi ulasan selalu ditolak. */
class EmptyRentalDirectory implements RentalDirectory
{
    public function find(int $rentalId): ?RentalInfo
    {
        return null;
    }

    public function activeEndingOn(CarbonImmutable $date): iterable
    {
        return [];
    }

    public function activeEndedBefore(CarbonImmutable $date): iterable
    {
        return [];
    }
}
