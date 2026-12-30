<?php

namespace App\Providers;

use App\Contracts\RentalDirectory;
use App\Models\User;
use App\Services\EloquentRentalDirectory;
use Closure;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(RentalDirectory::class, EloquentRentalDirectory::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('admin', fn (User $user) => $user->role === 'admin');

        // Per akun dan IP, supaya satu orang yang salah sandi tidak mengunci seluruh jaringan kampus.
        RateLimiter::for('login', function (Request $request) {
            $login = $request->input('login');

            return Limit::perMinute(5)
                ->by((is_string($login) ? Str::lower(trim($login)) : '').'|'.$request->ip())
                ->response($this->tooManyAttempts());
        });

        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(5)
            ->by($request->ip())
            ->response($this->tooManyAttempts()));

        // Kodenya dikirim ke alamat yang diketik pengguna, jadi tidak boleh dipakai membanjiri orang lain.
        RateLimiter::for('campus-email', fn (Request $request) => [
            Limit::perMinute(3)->by("menit:{$request->user()->id}")->response($this->tooManyAttempts()),
            Limit::perHour(10)->by("jam:{$request->user()->id}")->response($this->tooManyAttempts('satu jam')),
        ]);

        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(10)
            ->by($request->ip())
            ->response($this->tooManyAttempts()));
    }

    private function tooManyAttempts(string $wait = 'satu menit'): Closure
    {
        return fn (Request $request, array $headers) => response()->json(
            ['message' => "Terlalu banyak percobaan. Coba lagi dalam {$wait}."],
            429,
            $headers,
        );
    }
}
