<?php

namespace App\Services;

use App\Mail\AccountMail;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Fitur 1: kode sekali pakai untuk admin, dikirim setelah kata sandinya benar. */
class AdminOtpService
{
    public const VALID_MINUTES = 10;

    private const MAX_ATTEMPTS = 5;

    private const LOCK_SECONDS = 900;

    /** Kode lama tidak berlaku lagi setelah kode baru dikirim. */
    public function send(User $admin): void
    {
        $this->ensureNotLocked($admin);

        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        Cache::put($this->key($admin), Hash::make($code), now()->addMinutes(self::VALID_MINUTES));

        try {
            Mail::to($admin)->send(new AccountMail(
                $admin,
                'Kode Masuk Moderator',
                'Masukkan kode ini untuk masuk. Berlaku '.self::VALID_MINUTES.' menit.',
                code: $code,
            ));
        } catch (Throwable $e) {
            report($e);
            abort(503, 'Kode tidak bisa dikirim ke email. Coba lagi sebentar.');
        }
    }

    public function verify(User $admin, string $code): void
    {
        $this->ensureNotLocked($admin);

        $hash = Cache::get($this->key($admin));
        if ($hash === null || ! Hash::check($code, $hash)) {
            // Dihitung per akun, jadi meminta kode baru tidak menambah jatah menebak.
            RateLimiter::hit($this->attemptsKey($admin), self::LOCK_SECONDS);

            throw ValidationException::withMessages(['otp' => ['Kode salah atau sudah kedaluwarsa.']]);
        }

        Cache::forget($this->key($admin));
        RateLimiter::clear($this->attemptsKey($admin));
    }

    private function ensureNotLocked(User $admin): void
    {
        $key = $this->attemptsKey($admin);
        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);
            abort(429, "Terlalu banyak kode salah. Coba lagi dalam {$minutes} menit.");
        }
    }

    private function key(User $admin): string
    {
        return "admin-otp:{$admin->id}";
    }

    private function attemptsKey(User $admin): string
    {
        return "admin-otp-attempts:{$admin->id}";
    }
}
