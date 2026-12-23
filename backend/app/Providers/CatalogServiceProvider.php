<?php

namespace App\Providers;

use App\Contracts\ItemSchedule;
use App\Services\DummyItemSchedule;
use App\Services\EmptyItemSchedule;
use Illuminate\Support\ServiceProvider;

/** Fitur 5 (Katalog dan Pencarian). */
class CatalogServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // SEMENTARA: ganti dengan implementasi yang membaca tabel sewa (Fitur 7).
        $this->app->singleton(ItemSchedule::class, $this->app->environment('local')
            ? DummyItemSchedule::class
            : EmptyItemSchedule::class);
    }
}
