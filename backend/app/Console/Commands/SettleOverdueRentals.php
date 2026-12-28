<?php

namespace App\Console\Commands;

use App\Services\HandoverService;
use App\Services\NoShowService;
use Illuminate\Console\Command;

class SettleOverdueRentals extends Command
{
    protected $signature = 'rentals:settle-overdue';

    protected $description = 'Selesaikan sewa lunas yang melewati batas tanggapan supaya uangnya tidak tertahan';

    public function handle(NoShowService $noShows, HandoverService $handovers): int
    {
        $this->info("Sewa diselesaikan otomatis: {$noShows->settleOverdue()} COD, {$handovers->settleOverdue()} pengembalian.");

        return self::SUCCESS;
    }
}
