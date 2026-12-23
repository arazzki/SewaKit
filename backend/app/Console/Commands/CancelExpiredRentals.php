<?php

namespace App\Console\Commands;

use App\Services\RentalCancellationService;
use Illuminate\Console\Command;

class CancelExpiredRentals extends Command
{
    protected $signature = 'rentals:cancel-expired';

    protected $description = 'Batalkan pengajuan yang tidak ditanggapi 24 jam dan pesanan yang tidak dibayar 2 jam';

    public function handle(RentalCancellationService $cancellations): int
    {
        $this->info("Sewa dibatalkan otomatis: {$cancellations->cancelExpired()}.");

        return self::SUCCESS;
    }
}
