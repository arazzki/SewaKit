<?php

namespace App\Providers;

use App\Contracts\ItemDirectory;
use App\Contracts\RentalDirectory;
use App\Models\User;
use App\Services\DummyItemDirectory;
use App\Services\DummyRentalDirectory;
use App\Services\EmptyItemDirectory;
use App\Services\EmptyRentalDirectory;
use Illuminate\Support\Facades\Gate;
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

        // SEMENTARA (fitur 11 & 12): ganti dengan implementasi yang membaca tabel sewa.
        $this->app->bind(RentalDirectory::class, $this->app->environment('local')
            ? DummyRentalDirectory::class
            : EmptyRentalDirectory::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('admin', fn (User $user) => $user->role === 'admin');
    }
}
