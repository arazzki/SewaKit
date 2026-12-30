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

/** Kode 6 angka sekali pakai lewat email. $purpose memisahkan kode untuk keperluan yang berbeda. */
class EmailCodeService
{
    public const VALID_MINUTES = 10;

    private const MAX_ATTEMPTS = 5;

    private const LOCK_SECONDS = 900;

    /** Kode lama tidak berlaku lagi setelah kode baru dikirim. */
    public function send(string $purpose, User $user, string $to, string $title, string $body): void
    {
        $this->ensureNotLocked($purpose, $user);

        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        Cache::put($this->key($purpose, $user), ['hash' => Hash::make($code), 'to' => $to], now()->addMinutes(self::VALID_MINUTES));

        try {
            Mail::to($to)->send(new AccountMail(
                $user,
                $title,
                "{$body} Berlaku ".self::VALID_MINUTES.' menit.',
                code: $code,
            ));
        } catch (Throwable $e) {
            report($e);
            abort(503, 'Kode tidak bisa dikirim ke email. Coba lagi sebentar.');
        }
    }

    /**
     * @param  string  $field  Kolom form tempat pesan salahnya ditampilkan.
     * @return string Email tujuan kode itu.
     */
    public function verify(string $purpose, User $user, string $code, string $field): string
    {
        $this->ensureNotLocked($purpose, $user);

        $sent = Cache::get($this->key($purpose, $user));
        if ($sent === null || ! Hash::check($code, $sent['hash'])) {
            // Dihitung per akun, jadi meminta kode baru tidak menambah jatah menebak.
            RateLimiter::hit($this->attemptsKey($purpose, $user), self::LOCK_SECONDS);

            throw ValidationException::withMessages([$field => ['Kode salah atau sudah kedaluwarsa.']]);
        }

        Cache::forget($this->key($purpose, $user));
        RateLimiter::clear($this->attemptsKey($purpose, $user));

        return $sent['to'];
    }

    private function ensureNotLocked(string $purpose, User $user): void
    {
        $key = $this->attemptsKey($purpose, $user);
        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);
            abort(429, "Terlalu banyak kode salah. Coba lagi dalam {$minutes} menit.");
        }
    }

    private function key(string $purpose, User $user): string
    {
        return "email-code:{$purpose}:{$user->id}";
    }

    private function attemptsKey(string $purpose, User $user): string
    {
        return "email-code-attempts:{$purpose}:{$user->id}";
    }
}
