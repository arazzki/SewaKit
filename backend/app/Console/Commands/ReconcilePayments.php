<?php

namespace App\Console\Commands;

use App\Services\PaymentService;
use Illuminate\Console\Command;

class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile';

    protected $description = 'Cocokkan pembayaran dengan Xendit dan kirim pengembalian dana';

    public function handle(PaymentService $payments): int
    {
        $payments->reconcile();

        return self::SUCCESS;
    }
}
