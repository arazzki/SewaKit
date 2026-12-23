<?php

namespace App\Data;

use Carbon\CarbonImmutable;

/** Satu tanggal yang sudah terisi pada jadwal sebuah barang. */
final readonly class ScheduleSlot
{
    public const BOOKED = 'booked';

    public const HOLD = 'hold';

    public function __construct(
        public CarbonImmutable $date,
        public string $status,
        public ?string $note = null,
    ) {}
}
