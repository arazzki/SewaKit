<?php

namespace App\Services;

use App\Exceptions\RentalConflictException;
use App\Models\FineBill;
use App\Models\Rental;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletCredit;
use App\Models\Withdrawal;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Fitur 4: satu-satunya jalan untuk mengubah saldo pemilik. */
class WalletService
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function walletOf(User $owner): Wallet
    {
        return Wallet::createOrFirst(['owner_id' => $owner->id])->refresh();
    }

    /**
     * Masukkan bagian pemilik (owner_compensation) ke saldonya. Aman dipanggil berulang.
     * Dipanggil RentalTransition setiap kali status sewa berubah.
     */
    public function credit(Rental $rental): void
    {
        $this->add($rental, WalletCredit::TYPE_RENT, (int) $rental->owner_compensation);
    }

    /** Masukkan denda yang sudah dibayar penyewa ke saldo pemilik. Aman dipanggil berulang. */
    public function creditFine(FineBill $bill): void
    {
        $this->add($bill->rental, WalletCredit::TYPE_FINE, $bill->amount);
    }

    private function add(Rental $rental, string $type, int $amount): void
    {
        if ($amount === 0) {
            return;
        }

        DB::transaction(function () use ($rental, $type, $amount): void {
            $wallet = $this->walletOf($rental->owner);
            $credit = WalletCredit::createOrFirst(
                ['rental_id' => $rental->id, 'type' => $type],
                ['wallet_id' => $wallet->id, 'amount' => $amount],
            );

            if ($credit->wasRecentlyCreated) {
                Wallet::whereKey($wallet->id)->incrementEach(['balance' => $amount, 'total_earned' => $amount]);
            }
        });
    }

    /**
     * Saldo langsung dipotong supaya uang yang sama tidak diajukan dua kali.
     *
     * @param  array{amount: int, bank_name: string, account_number: string, account_name: string, notes?: string|null}  $data
     */
    public function requestWithdrawal(User $owner, array $data): Withdrawal
    {
        return DB::transaction(function () use ($owner, $data): Withdrawal {
            $wallet = Wallet::lockForUpdate()->findOrFail($this->walletOf($owner)->id);

            if ($wallet->balance < $data['amount']) {
                throw ValidationException::withMessages(['amount' => ['Saldo tidak mencukupi untuk penarikan dana.']]);
            }
            $wallet->decrement('balance', $data['amount']);

            return $wallet->withdrawals()->create([
                ...$data,
                'owner_id' => $owner->id,
                'status' => Withdrawal::STATUS_PENDING,
            ]);
        });
    }

    /** Admin sudah mentransfer uangnya ke rekening pemilik. */
    public function approve(Withdrawal $withdrawal, User $admin): Withdrawal
    {
        $approved = $this->process($withdrawal, $admin, function (Withdrawal $fresh): array {
            $fresh->wallet()->increment('total_withdrawn', $fresh->amount);

            return ['status' => Withdrawal::STATUS_APPROVED];
        });
        $this->notifications->withdrawalApproved($approved->owner, $approved->amount, $approved->bank_name);

        return $approved;
    }

    public function reject(Withdrawal $withdrawal, User $admin, string $reason): Withdrawal
    {
        $rejected = $this->process($withdrawal, $admin, function (Withdrawal $fresh) use ($reason): array {
            $fresh->wallet()->increment('balance', $fresh->amount);

            return ['status' => Withdrawal::STATUS_REJECTED, 'reject_reason' => $reason];
        });
        $this->notifications->withdrawalRejected($rejected->owner, $rejected->amount, $reason);

        return $rejected;
    }

    /** @param  Closure(Withdrawal): array<string, mixed>  $changes  Menerima baris yang sudah terkunci. */
    private function process(Withdrawal $withdrawal, User $admin, Closure $changes): Withdrawal
    {
        abort_if($withdrawal->owner_id === $admin->id, 403, 'Penarikan milik sendiri harus diproses Admin lain.');

        return DB::transaction(function () use ($withdrawal, $admin, $changes): Withdrawal {
            $fresh = Withdrawal::lockForUpdate()->findOrFail($withdrawal->id);
            if ($fresh->status !== Withdrawal::STATUS_PENDING) {
                throw new RentalConflictException('Penarikan ini sudah diproses. Muat ulang halaman.');
            }

            $fresh->update([...$changes($fresh), 'processed_by_id' => $admin->id, 'processed_at' => now()]);

            return $fresh;
        });
    }
}
