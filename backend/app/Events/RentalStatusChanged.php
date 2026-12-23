<?php

namespace App\Events;

use App\Enums\RentalStatus;
use App\Models\Rental;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Dikirim setelah status sewa tersimpan. Fitur lain (notifikasi, refund, saldo)
 * cukup membuat listener untuk event ini.
 */
class RentalStatusChanged implements ShouldDispatchAfterCommit
{
    use Dispatchable, SerializesModels;

    /** $from bernilai null untuk pengajuan baru. */
    public function __construct(public Rental $rental, public ?RentalStatus $from) {}
}
