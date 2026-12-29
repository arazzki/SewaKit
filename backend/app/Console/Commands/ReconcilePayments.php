<?php

namespace App\Console\Commands;

use App\Services\FineBillService;
use App\Services\PaymentService;
use Illuminate\Console\Command;

class ReconcilePayments extends Command
{
    protected $signature = 'payments:reconcile';

    protected $description = 'Cocokkan pembayaran dengan Xendit dan kirim pengembalian dana';

    public function handle(PaymentService $payments, FineBillService $fines): int
    {
        $payments->reconcile();
        $fines->reconcile();

        return self::SUCCESS;
    }
}
