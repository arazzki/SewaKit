<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Fitur 1: blokir akun bermasalah.
 *
 * Sewa yang sudah dibayar tidak disentuh. Kalau pihak yang diblokir tidak bisa melanjutkannya,
 * batas waktu di NoShowService dan HandoverService yang menyelesaikan uangnya.
 */
class AccountBlockService
{
    public function __construct(
        private readonly RentalCancellationService $cancellations,
        private readonly NotificationService $notifications,
    ) {}

    public function block(User $target, User $admin, string $reason): User
    {
        $user = DB::transaction(function () use ($target, $admin, $reason): User {
            $user = User::lockForUpdate()->findOrFail($target->id);
            abort_if($user->role === 'admin', 403, 'Akun admin tidak bisa diblokir.');
            abort_if($user->isBlocked(), 409, 'Akun ini sudah diblokir.');

            $user->forceFill(['blocked_at' => now(), 'blocked_reason' => $reason, 'blocked_by_id' => $admin->id])->save();
            $user->tokens()->delete();

            return $user;
        });

        $this->cancellations->cancelUnpaidOf($user);
        $this->notifications->accountBlocked($user, $reason);

        return $user;
    }

    public function unblock(User $target): User
    {
        $user = DB::transaction(function () use ($target): User {
            $user = User::lockForUpdate()->findOrFail($target->id);
            abort_unless($user->isBlocked(), 409, 'Akun ini tidak sedang diblokir.');

            $user->forceFill(['blocked_at' => null, 'blocked_reason' => null, 'blocked_by_id' => null])->save();

            return $user;
        });

        $this->notifications->accountUnblocked($user);

        return $user;
    }
}
