<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

/** Fitur 1: penyewa membuktikan dirinya mahasiswa. Email untuk masuk tidak berubah. */
class CampusVerificationService
{
    /**
     * Alamat dengan '+' ditolak karena masuk ke kotak surat yang sama,
     * jadi satu orang bisa memverifikasi banyak akun.
     */
    public const EMAIL_PATTERN = '/^[a-z0-9][a-z0-9._-]*@student\.telkomuniversity\.ac\.id$/D';

    private const PURPOSE = 'campus-email';

    private const TAKEN = 'Email kampus ini sudah dipakai akun lain.';

    public function __construct(private readonly EmailCodeService $codes) {}

    /** $email sudah huruf kecil dan cocok dengan EMAIL_PATTERN. */
    public function send(User $user, string $email): void
    {
        $this->ensureUnverified($user);
        if (User::where('campus_email', $email)->exists()) {
            throw $this->taken();
        }

        $this->codes->send(self::PURPOSE, $user, $email, 'Verifikasi Email Kampus', 'Masukkan kode ini di SewaKit supaya Anda bisa menyewa barang.');
    }

    public function verify(User $user, string $code): User
    {
        $this->ensureUnverified($user);
        $email = $this->codes->verify(self::PURPOSE, $user, $code, 'code');

        try {
            $user->forceFill(['campus_email' => $email, 'campus_verified_at' => now()])->save();
        } catch (UniqueConstraintViolationException) {
            // Akun lain lebih dulu selesai memverifikasi email yang sama.
            throw $this->taken();
        }

        return $user;
    }

    private function ensureUnverified(User $user): void
    {
        abort_if($user->isCampusVerified(), 409, 'Akun ini sudah terverifikasi.');
    }

    private function taken(): ValidationException
    {
        return ValidationException::withMessages(['campus_email' => [self::TAKEN]]);
    }
}
