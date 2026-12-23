<?php

namespace App\Services;

use App\Contracts\RentalDirectory;
use App\Data\RentalInfo;
use App\Enums\RentalStatus;
use App\Models\Rental;
use Carbon\CarbonImmutable;

/** Data sewa dari tabel rentals untuk fitur ulasan dan pengingat. */
class EloquentRentalDirectory implements RentalDirectory
{
    public function find(int $rentalId): ?RentalInfo
    {
        $rental = Rental::find($rentalId);

        return $rental === null ? null : $this->toInfo($rental);
    }

    public function activeEndingOn(CarbonImmutable $date): iterable
    {
        return $this->active('=', $date);
    }

    public function activeEndedBefore(CarbonImmutable $date): iterable
    {
        return $this->active('<', $date);
    }

    /** @return iterable<RentalInfo> Hanya sewa yang barangnya sedang di tangan penyewa. */
    private function active(string $operator, CarbonImmutable $date): iterable
    {
        return Rental::where('status', RentalStatus::DISEWA)
            ->whereDate('end_date', $operator, $date->toDateString())
            ->lazyById()
            ->map($this->toInfo(...));
    }

    private function toInfo(Rental $rental): RentalInfo
    {
        return new RentalInfo(
            $rental->id,
            $rental->item_id,
            $rental->item_name,
            $rental->owner_id,
            $rental->renter_id,
            $rental->end_date->toImmutable(),
            $rental->status === RentalStatus::SELESAI,
        );
    }
}
