<?php

namespace App\Services;

use App\Contracts\RentalDirectory;
use App\Data\RentalInfo;
use App\Models\User;
use Carbon\CarbonImmutable;

/**
 * SEMENTARA: data sewa contoh untuk APP_ENV=local, memakai akun dari
 * ReviewNotificationSeeder. Hapus setelah tabel sewa (fitur 7) tersedia.
 */
class DummyRentalDirectory implements RentalDirectory
{
    public const RENTER_EMAIL = 'penyewa@sewakit.test';

    public const OWNER_EMAIL = 'pemilik@sewakit.test';

    public function find(int $rentalId): ?RentalInfo
    {
        return collect($this->rentals())->firstWhere('id', $rentalId);
    }

    public function activeEndingOn(CarbonImmutable $date): iterable
    {
        return collect($this->rentals())
            ->filter(fn (RentalInfo $r) => ! $r->isCompleted && $r->endDate->toDateString() === $date->toDateString());
    }

    public function activeEndedBefore(CarbonImmutable $date): iterable
    {
        return collect($this->rentals())
            ->filter(fn (RentalInfo $r) => ! $r->isCompleted && $r->endDate->toDateString() < $date->toDateString());
    }

    /** @return list<RentalInfo> */
    private function rentals(): array
    {
        $renterId = User::where('email', self::RENTER_EMAIL)->value('id');
        $ownerId = User::where('email', self::OWNER_EMAIL)->value('id');

        if ($renterId === null || $ownerId === null) {
            return [];
        }

        $today = CarbonImmutable::today(NotificationService::TIMEZONE);

        return [
            new RentalInfo(1, 1, 'ESP32 DevKit V1', $ownerId, $renterId, $today->subDays(7), true),
            new RentalInfo(2, 2, 'Kamera Mirrorless', $ownerId, $renterId, $today->subDays(3), true),
            new RentalInfo(3, 3, 'Multimeter Digital', $ownerId, $renterId, $today->addDay(), false),
            new RentalInfo(4, 4, 'Proyektor Mini', $ownerId, $renterId, $today->subDay(), false),
        ];
    }
}
