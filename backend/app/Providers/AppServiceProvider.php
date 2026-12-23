<?php

namespace App\Providers;

use App\Contracts\ItemDirectory;
use App\Contracts\RentalDirectory;
use App\Services\DummyItemDirectory;
use App\Services\EloquentRentalDirectory;
use App\Services\EmptyItemDirectory;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // SEMENTARA (fitur 7): ganti dengan implementasi yang membaca tabel barang (fitur 3).
        $this->app->bind(ItemDirectory::class, $this->app->environment('local')
            ? DummyItemDirectory::class
            : EmptyItemDirectory::class);

        $this->app->bind(RentalDirectory::class, EloquentRentalDirectory::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
