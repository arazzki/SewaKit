<?php

namespace App\Data;

/** Pembagian uang saat sewa batal, dalam rupiah. */
final readonly class Settlement
{
    public function __construct(
        public int $refundAmount,
        public int $ownerCompensation,
    ) {}
}
