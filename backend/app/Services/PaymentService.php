<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Exceptions\PaymentGatewayException;
use App\Exceptions\RentalConflictException;
use App\Models\Payment;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Fitur 9: pembayaran sewa + deposit dan pengembalian dana.
 *
 * Kabar lunas bisa datang dari webhook, dari penyewa yang kembali ke aplikasi, atau dari
 * payments:reconcile. Ketiganya lewat applyInvoice(), jadi aman datang berulang.
 */
class PaymentService
{
    public function __construct(
        private readonly XenditPaymentService $xendit,
        private readonly RentalBookingService $bookings,
        private readonly NotificationService $notifications,
    ) {}

    /** Tagihan yang bisa dibayar untuk sewa ini; yang masih terbuka dipakai lagi. */
    public function invoiceFor(Rental $rental): Payment
    {
        try {
            // Tanpa kunci, dua klik bersamaan membuat dua tagihan yang sama-sama bisa dibayar.
            return Cache::lock("rental-payment:{$rental->id}", 30)->block(5, fn () => $this->findOrCreateInvoice($rental->fresh()));
        } catch (LockTimeoutException) {
            throw new RentalConflictException('Tagihan sedang dibuat. Coba lagi.');
        }
    }

    private function findOrCreateInvoice(Rental $rental): Payment
    {
        if (! $rental->isPayable()) {
            throw new RentalConflictException('Sewa ini tidak sedang menunggu pembayaran.');
        }

        $open = $this->latest($rental, [Payment::STATUS_PENDING, Payment::STATUS_PAID]);
        if ($open?->invoice_url !== null) {
            return $open;
        }

        $payment = Payment::create([
            'rental_id' => $rental->id,
            'external_id' => "sewakit-{$rental->id}-".Str::lower(Str::random(12)),
            'rental_amount' => $rental->rental_cost,
            'deposit_amount' => $rental->deposit_amount,
            'total_amount' => $rental->rental_cost + $rental->deposit_amount,
            'status' => Payment::STATUS_PENDING,
            'expired_at' => $rental->payment_expires_at,
        ]);

        try {
            $invoice = $this->xendit->createInvoice(
                $payment,
                $rental->renter->email,
                ($rental->deposit_amount > 0 ? 'Sewa dan deposit ' : 'Sewa ').$rental->item_name,
                rtrim((string) config('app.frontend_url'), '/')."/payments?rental={$rental->id}",
            );
        } catch (PaymentGatewayException $e) {
            $payment->update(['status' => Payment::STATUS_FAILED]);

            throw $e;
        }

        $payment->update([
            'xendit_invoice_id' => $invoice['id'],
            'invoice_url' => $invoice['invoice_url'],
            'xendit_payload' => $invoice,
        ]);

        return $payment;
    }

    /** Keadaan pembayaran terbaru. Bertanya ke Xendit kalau belum lunas, karena webhook bisa terlambat. */
    public function check(Rental $rental): ?Payment
    {
        $payment = $this->latest($rental, [Payment::STATUS_PENDING, Payment::STATUS_PAID, Payment::STATUS_EXPIRED, Payment::STATUS_REFUNDED]);

        if ($payment?->status === Payment::STATUS_PENDING && $payment->xendit_invoice_id !== null) {
            $this->applyInvoice($payment, $this->xendit->getInvoice($payment->xendit_invoice_id));
        }

        return $payment?->fresh();
    }

    /**
     * Catat status tagihan dari Xendit.
     *
     * @param  array<string, mixed>  $invoice
     *
     * @throws LockTimeoutException Uangnya sudah tercatat, tetapi sewanya belum; coba lagi.
     */
    public function applyInvoice(Payment $payment, array $invoice): void
    {
        $status = $invoice['status'] ?? null;

        if ($status === 'EXPIRED') {
            Payment::whereKey($payment->id)
                ->where('status', Payment::STATUS_PENDING)
                ->update(['status' => Payment::STATUS_EXPIRED]);

            return;
        }
        if (! in_array($status, ['PAID', 'SETTLED'], true)) {
            return;
        }

        $received = (int) ($invoice['paid_amount'] ?? $invoice['amount'] ?? 0);
        if ($received < $payment->total_amount) {
            Log::error('Uang yang diterima kurang dari tagihan.', ['payment_id' => $payment->id, 'received' => $received]);

            return;
        }

        DB::transaction(function () use ($payment, $invoice): void {
            $fresh = Payment::lockForUpdate()->findOrFail($payment->id);
            if (! in_array($fresh->status, [Payment::STATUS_PAID, Payment::STATUS_REFUNDED], true)) {
                $fresh->update(['status' => Payment::STATUS_PAID, 'paid_at' => now(), 'xendit_payload' => $invoice]);
            }
        });

        $this->settle($payment->fresh());
    }

    /** Lunasi sewanya. Kalau sudah tidak bisa, refundDue() membuat uangnya dikembalikan. */
    private function settle(Payment $payment): void
    {
        if ($payment->status !== Payment::STATUS_PAID) {
            return;
        }

        try {
            $rental = $this->bookings->markPaid($payment->rental_id);
        } catch (RentalConflictException) {
            return;
        }

        foreach ([$rental->renter, $rental->owner] as $user) {
            $this->notifications->paymentReceived($user, $rental->item_name, $rental->id);
        }
    }

    /** Xendit mengabari bahwa pengembalian dana yang tadinya diterima ternyata gagal. */
    public function refundFailed(Payment $payment, string $reason, ?string $refundId = null): void
    {
        // Kabar lama yang dikirim ulang tidak boleh membatalkan refund yang lebih baru atau yang manual.
        $isStale = $refundId !== null && $payment->xendit_refund_id !== null && $refundId !== $payment->xendit_refund_id;
        if ($isStale || $payment->refund_note !== null) {
            return;
        }

        $payment->update([
            'status' => Payment::STATUS_PAID,
            'refunded_amount' => 0,
            'refund_error' => $reason,
        ]);
        Log::error('Pengembalian dana gagal di Xendit.', ['payment_id' => $payment->id, 'reason' => $reason]);
    }

    /** Kirim ulang refund yang gagal sebagai permintaan baru. */
    public function retryRefund(Payment $payment, User $admin): Payment
    {
        $payment = $this->takeFailedRefund($payment, $admin, fn (Payment $fresh): array => [
            'refund_error' => null,
            'refund_retries' => $fresh->refund_retries + 1,
        ]);
        // Kalau Xendit tidak bisa dihubungi, scheduler melanjutkan dengan kunci yang sama.
        $this->refund($payment);

        if ($payment->refund_error !== null) {
            throw new RentalConflictException('Xendit masih menolak pengembalian ini. Kirim uangnya secara manual.');
        }

        return $payment;
    }

    /** Admin sudah mengirim uangnya sendiri di luar Xendit. */
    public function refundManually(Payment $payment, User $admin, string $note): Payment
    {
        $payment = $this->takeFailedRefund($payment, $admin, fn (Payment $fresh): array => [
            'refund_error' => null,
            'refund_note' => $note,
            'refund_handled_by_id' => $admin->id,
            ...$this->refunded($fresh, $fresh->refundDue()),
        ]);
        $this->notifications->refundedManually($payment->rental->renter, $payment->refunded_amount, $payment->rental->item_name, $payment->rental_id, $note);

        return $payment;
    }

    /** @param  callable(Payment): array<string, mixed>  $changes  menerima baris yang sudah terkunci */
    private function takeFailedRefund(Payment $payment, User $admin, callable $changes): Payment
    {
        abort_if($payment->rental->renter_id === $admin->id, 403, 'Pengembalian dana milik sendiri harus diproses Admin lain.');

        return DB::transaction(function () use ($payment, $changes): Payment {
            $fresh = Payment::lockForUpdate()->findOrFail($payment->id);
            if ($fresh->refund_error === null) {
                throw new RentalConflictException('Pengembalian dana ini sudah diproses. Muat ulang halaman.');
            }
            $fresh->update($changes($fresh));

            return $fresh;
        });
    }

    /** @return array<string, mixed> */
    private function refunded(Payment $payment, int $amount): array
    {
        return [
            'refunded_amount' => $amount,
            'status' => $amount >= $payment->total_amount ? Payment::STATUS_REFUNDED : Payment::STATUS_PAID,
        ];
    }

    /** Dipanggil scheduler tiap menit. Satu pembayaran bermasalah tidak menahan yang lain. */
    public function reconcile(): void
    {
        $this->each(
            Payment::where('status', Payment::STATUS_PENDING)->whereNotNull('xendit_invoice_id'),
            function (Payment $payment): void {
                $this->applyInvoice($payment, $this->xendit->getInvoice($payment->xendit_invoice_id));

                if ($payment->refresh()->status === Payment::STATUS_PENDING && ! $payment->rental->isPayable()) {
                    $this->applyInvoice($payment, $this->xendit->expireInvoice($payment->xendit_invoice_id));
                }
            },
        );

        // Sudah dibayar, tetapi barangnya sedang diproses saat webhook datang.
        $this->each(
            Payment::where('status', Payment::STATUS_PAID)
                ->whereHas('rental', fn (Builder $q) => $q->where('status', RentalStatus::DISETUJUI_MENUNGGU_BAYAR)),
            $this->settle(...),
        );

        $this->each(
            Payment::where('status', Payment::STATUS_PAID)
                ->where('refunded_amount', 0)
                ->whereNull('refund_error')
                ->whereHas('rental', fn (Builder $q) => $q->whereNull('paid_at')->orWhere('refund_amount', '>', 0)),
            $this->refund(...),
        );
    }

    private function refund(Payment $payment): void
    {
        $amount = $payment->refundDue();
        if ($amount === 0) {
            return;
        }

        try {
            $refund = $this->xendit->createRefund($payment, $amount);
        } catch (PaymentGatewayException $e) {
            if (! $e->isRefused) {
                throw $e;
            }
            $this->refundFailed($payment, $e->getMessage());

            return;
        }

        if (($refund['status'] ?? null) === 'FAILED') {
            $this->refundFailed($payment, (string) ($refund['failure_code'] ?? 'FAILED'));

            return;
        }

        $payment->update([...$this->refunded($payment, $amount), 'xendit_refund_id' => $refund['id'] ?? null]);
    }

    /**
     * @param  Builder<Payment>  $query
     * @param  callable(Payment): void  $callback
     */
    private function each(Builder $query, callable $callback): void
    {
        foreach ($query->with('rental')->orderBy('id')->get() as $payment) {
            try {
                $callback($payment);
            } catch (Throwable $e) {
                report($e);
            }
        }
    }

    /** @param  list<string>  $statuses */
    private function latest(Rental $rental, array $statuses): ?Payment
    {
        return Payment::where('rental_id', $rental->id)->whereIn('status', $statuses)->latest('id')->first();
    }
}
