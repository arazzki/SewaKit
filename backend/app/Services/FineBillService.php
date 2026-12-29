<?php

namespace App\Services;

use App\Exceptions\PaymentGatewayException;
use App\Exceptions\RentalConflictException;
use App\Models\FineBill;
use App\Models\Rental;
use App\Models\User;
use Closure;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Tagihan denda sewa tanpa deposit.
 *
 * UNPAID ── dibayar lewat Xendit ──▶ PAID, uangnya masuk saldo pemilik
 *        └─ dihapus Admin ──▶ WAIVED
 *
 * Uang di sini tidak pernah dikembalikan otomatis, karena itu terpisah dari PaymentService.
 */
class FineBillService
{
    public function __construct(
        private readonly XenditPaymentService $xendit,
        private readonly WalletService $wallets,
        private readonly NotificationService $notifications,
    ) {}

    /** Dipanggil di dalam transaksi yang menyelesaikan sewanya. Pemberitahuannya dikirim setelah itu. */
    public function open(Rental $rental, int $amount): FineBill
    {
        return FineBill::firstOrCreate(['rental_id' => $rental->id], ['amount' => $amount]);
    }

    /** Tautan bayar untuk tagihan ini; yang masih terbuka dipakai lagi. */
    public function invoiceFor(FineBill $bill): FineBill
    {
        return $this->locked($bill, function (FineBill $bill): FineBill {
            $this->ensureUnpaid($bill);
            $bill = $this->refreshFromXendit($bill);
            if ($bill->status !== FineBill::STATUS_UNPAID || $bill->invoice_url !== null) {
                return $bill;
            }

            // Disimpan dulu, supaya kabar dari Xendit tetap dikenali walau jawabannya tidak sampai.
            $bill->update(['external_id' => "sewakit-denda-{$bill->rental_id}-".Str::lower(Str::random(12))]);
            $invoice = $this->xendit->createFineInvoice(
                $bill,
                $bill->rental->renter->email,
                "Denda sewa {$bill->rental->item_name}",
                rtrim((string) config('app.frontend_url'), '/')."/disputes?bill={$bill->id}",
            );
            $bill->update([
                'xendit_invoice_id' => $invoice['id'],
                'invoice_url' => $invoice['invoice_url'],
                'xendit_payload' => $invoice,
            ]);

            return $bill;
        });
    }

    /** Keadaan terbaru, ditanyakan ke Xendit karena webhook bisa terlambat. */
    public function check(FineBill $bill): FineBill
    {
        return $this->refreshFromXendit($bill->fresh());
    }

    /**
     * Catat status tagihan dari Xendit. Aman dipanggil berulang.
     *
     * @param  array<string, mixed>  $invoice
     */
    public function applyInvoice(FineBill $bill, array $invoice): void
    {
        $status = $invoice['status'] ?? null;

        if ($status === 'EXPIRED') {
            // Hanya tautan yang sedang dipakai; kabar lama tidak boleh menutup tautan baru.
            FineBill::unpaid()->whereKey($bill->id)->where('external_id', $bill->external_id)->update([
                'external_id' => null, 'xendit_invoice_id' => null, 'invoice_url' => null,
            ]);

            return;
        }
        if (! in_array($status, ['PAID', 'SETTLED'], true)) {
            return;
        }

        $received = (int) ($invoice['paid_amount'] ?? $invoice['amount'] ?? 0);
        if ($received < $bill->amount) {
            Log::error('Uang denda yang diterima kurang dari tagihan.', ['fine_bill_id' => $bill->id, 'received' => $received]);

            return;
        }

        $isNew = DB::transaction(function () use ($bill, $invoice): bool {
            $fresh = FineBill::lockForUpdate()->findOrFail($bill->id);
            if ($fresh->status === FineBill::STATUS_WAIVED) {
                Log::error('Tagihan denda yang sudah dihapus ternyata dibayar.', ['fine_bill_id' => $fresh->id]);
            }
            if ($fresh->status !== FineBill::STATUS_UNPAID) {
                return false;
            }

            $fresh->update(['status' => FineBill::STATUS_PAID, 'paid_at' => now(), 'xendit_payload' => $invoice]);
            // Di transaksi yang sama: tagihan lunas dan saldo pemilik terisi, atau tidak keduanya.
            $this->wallets->creditFine($fresh);

            return true;
        });

        if ($isNew) {
            $this->notifications->finePaid($bill->rental, $bill->amount);
        }
    }

    /** Admin menghapus tagihan, misalnya karena sudah dibayar tunai. Tidak mengisi saldo pemilik. */
    public function waive(FineBill $bill, User $admin, string $reason): FineBill
    {
        abort_if(
            in_array($admin->id, [$bill->rental->renter_id, $bill->rental->owner_id], true),
            403,
            'Anda pihak dalam sewa ini, jadi harus diproses Admin lain.',
        );

        $waived = $this->locked($bill, function (FineBill $bill) use ($admin, $reason): FineBill {
            $this->ensureUnpaid($bill);
            // Tautannya dimatikan dulu, supaya penyewa tidak membayar tagihan yang sudah dihapus.
            $this->closeInvoice($bill);

            return DB::transaction(function () use ($bill, $admin, $reason): FineBill {
                $fresh = FineBill::lockForUpdate()->findOrFail($bill->id);
                if ($fresh->status === FineBill::STATUS_PAID) {
                    throw new RentalConflictException('Tagihan ini ternyata sudah dibayar, jadi tidak bisa dihapus.');
                }
                $fresh->update([
                    'status' => FineBill::STATUS_WAIVED,
                    'waived_by_id' => $admin->id,
                    'waive_reason' => $reason,
                    'waived_at' => now(),
                ]);

                return $fresh;
            });
        });
        $this->notifications->fineWaived($waived->rental, $waived->amount, $reason);

        return $waived;
    }

    /** Dipanggil scheduler tiap menit. Satu tagihan bermasalah tidak menahan yang lain. */
    public function reconcile(): void
    {
        foreach (FineBill::unpaid()->whereNotNull('xendit_invoice_id')->with('rental')->orderBy('id')->get() as $bill) {
            try {
                $this->refreshFromXendit($bill);
            } catch (Throwable $e) {
                report($e);
            }
        }
    }

    private function refreshFromXendit(FineBill $bill): FineBill
    {
        if ($bill->status !== FineBill::STATUS_UNPAID || $bill->xendit_invoice_id === null) {
            return $bill;
        }
        $this->applyInvoice($bill, $this->xendit->getInvoice($bill->xendit_invoice_id));

        return $bill->refresh();
    }

    /** Setelah ini tagihannya pasti tidak bisa dibayar lagi, atau sudah tercatat lunas. */
    private function closeInvoice(FineBill $bill): void
    {
        if ($bill->xendit_invoice_id === null) {
            return;
        }

        try {
            $invoice = $this->xendit->expireInvoice($bill->xendit_invoice_id);
        } catch (PaymentGatewayException $e) {
            if (! $e->isRefused) {
                throw $e;
            }
            // Ditolak karena sudah dibayar atau sudah kedaluwarsa.
            $invoice = $this->xendit->getInvoice($bill->xendit_invoice_id);
        }
        if (($invoice['status'] ?? null) === 'PENDING') {
            throw new PaymentGatewayException('Tautan bayar denda belum tertutup di Xendit.');
        }

        $this->applyInvoice($bill, $invoice);
    }

    private function ensureUnpaid(FineBill $bill): void
    {
        if ($bill->status !== FineBill::STATUS_UNPAID) {
            throw new RentalConflictException('Tagihan ini sudah selesai. Muat ulang halaman.');
        }
    }

    /**
     * Tanpa kunci, dua klik bersamaan membuat dua tautan yang sama-sama bisa dibayar.
     *
     * @param  Closure(FineBill): FineBill  $callback
     */
    private function locked(FineBill $bill, Closure $callback): FineBill
    {
        try {
            return Cache::lock("fine-bill:{$bill->id}", 60)->block(5, fn () => $callback($bill->fresh()));
        } catch (LockTimeoutException) {
            throw new RentalConflictException('Tagihan sedang diproses. Coba lagi.');
        }
    }
}
