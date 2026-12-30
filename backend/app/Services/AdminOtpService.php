<?php

namespace App\Services;

use App\Models\User;

/** Fitur 1: kode sekali pakai untuk admin, dikirim setelah kata sandinya benar. */
class AdminOtpService
{
    private const PURPOSE = 'admin-otp';

    public function __construct(private readonly EmailCodeService $codes) {}

    public function send(User $admin): void
    {
        $this->codes->send(self::PURPOSE, $admin, $admin->email, 'Kode Masuk Moderator', 'Masukkan kode ini untuk masuk.');
    }

    public function verify(User $admin, string $code): void
    {
        $this->codes->verify(self::PURPOSE, $admin, $code, 'otp');
    }
}
