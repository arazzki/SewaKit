<?php

namespace App\Data;

use Carbon\CarbonImmutable;

/** Data sewa minimum yang dibutuhkan fitur ulasan dan pengingat. */
final readonly class RentalInfo
{
    public function __construct(
        public int $id,
        public ?int $itemId,
        public string $itemName,
        public int $ownerId,
        public int $renterId,
        public CarbonImmutable $endDate,
        public bool $isCompleted,
    ) {}
}
