<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Support\Facades\Gate;
use App\Contracts\RentalDirectory;
use App\Services\DummyRentalDirectory;
use App\Services\EmptyRentalDirectory;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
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
