<?php

namespace App\Providers;

use App\Contracts\ItemSchedule;
use App\Services\RentalItemSchedule;
use Illuminate\Support\ServiceProvider;

/** Fitur 5 (Katalog dan Pencarian). */
class CatalogServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(ItemSchedule::class, RentalItemSchedule::class);
    }
}
