<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Exceptions\PaymentGatewayException;
use App\Models\FineBill;
use App\Models\Payment;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/** Klien kecil untuk API Xendit. Aturan bisnisnya ada di PaymentService. */
class XenditPaymentService
{
    /** Jawaban yang tidak akan berubah kalau permintaan yang sama dikirim ulang. */
    private const REFUSED = [400, 404, 422];

    /**
     * Hanya metode yang bisa refund penuh dan sebagian, karena deposit selalu dikembalikan.
     * QRIS, transfer bank, dan gerai ritel sengaja tidak ada: refund-nya bisa ditolak Xendit.
     *
     * Angkanya batas refund dalam hari sejak pembayaran. Null berarti selalu ditawarkan: batasnya
     * 365 hari, dan daftar kosong diartikan Xendit sebagai semua metode.
     */
    private const REFUND_LIMIT_DAYS = [
        'CREDIT_CARD' => null,
        'DANA' => 30,
        'SHOPEEPAY' => null,
        'GOPAY' => 45,
    ];

    /** Cadangan setelah sewa berakhir untuk barang terlambat, pemeriksaan, dan sengketa. */
    private const REFUND_RESERVE_DAYS = 14;

    /** Tautan bayar denda berlaku sehari, lalu bisa dibuat ulang. */
    private const FINE_INVOICE_SECONDS = 86_400;

    public function isValidWebhookToken(?string $token): bool
    {
        $expected = (string) config('services.xendit.webhook_token');

        return $expected !== '' && $token !== null && hash_equals($expected, $token);
    }

    /** @return array<string, mixed> */
    public function createInvoice(Payment $payment, string $payerEmail, string $description, string $returnUrl): array
    {
        return $this->send(fn (PendingRequest $http) => $http->post('/v2/invoices', [
            'external_id' => $payment->external_id,
            'amount' => $payment->total_amount,
            'payer_email' => $payerEmail,
            'description' => $description,
            'invoice_duration' => max(1, (int) now()->diffInSeconds($payment->expired_at)),
            'success_redirect_url' => $returnUrl,
            'failure_redirect_url' => $returnUrl,
            'payment_methods' => $this->refundableMethods($payment),
        ]));
    }

    /**
     * Semua metode bayar yang aktif boleh dipakai, karena uang denda tidak pernah dikembalikan.
     *
     * @return array<string, mixed>
     */
    public function createFineInvoice(FineBill $bill, string $payerEmail, string $description, string $returnUrl): array
    {
        return $this->send(fn (PendingRequest $http) => $http->post('/v2/invoices', [
            'external_id' => $bill->external_id,
            'amount' => $bill->amount,
            'payer_email' => $payerEmail,
            'description' => $description,
            'invoice_duration' => self::FINE_INVOICE_SECONDS,
            'success_redirect_url' => $returnUrl,
            'failure_redirect_url' => $returnUrl,
        ]));
    }

    /** @return array<string, mixed> */
    public function getInvoice(string $invoiceId): array
    {
        return $this->send(fn (PendingRequest $http) => $http->get("/v2/invoices/{$invoiceId}"));
    }

    /** @return array<string, mixed> */
    public function expireInvoice(string $invoiceId): array
    {
        return $this->send(fn (PendingRequest $http) => $http->post("/invoices/{$invoiceId}/expire!"));
    }

    /**
     * Aman diulang: Xendit mengenali permintaan yang sama dari idempotency-key.
     * Kuncinya baru berganti kalau Admin mencoba lagi refund yang sudah pasti gagal.
     *
     * @return array<string, mixed>
     */
    public function createRefund(Payment $payment, int $amount): array
    {
        return $this->send(fn (PendingRequest $http) => $http
            ->withHeaders(['idempotency-key' => "refund-{$payment->external_id}-{$amount}".($payment->refund_retries > 0 ? "-{$payment->refund_retries}" : '')])
            ->post('/refunds', [
                'reference_id' => $payment->external_id,
                'invoice_id' => $payment->xendit_invoice_id,
                'amount' => $amount,
                'currency' => 'IDR',
                'reason' => $payment->rental->status === RentalStatus::SELESAI ? 'OTHERS' : 'CANCELLATION',
            ]));
    }

    /**
     * Metode yang refund-nya masih bisa dikirim saat deposit sewa ini waktunya kembali.
     *
     * @return list<string>
     */
    private function refundableMethods(Payment $payment): array
    {
        $refundBy = $payment->rental->end_date->copy()->addDays(self::REFUND_RESERVE_DAYS);

        return array_keys(array_filter(
            self::REFUND_LIMIT_DAYS,
            fn (?int $days): bool => $days === null || now()->addDays($days)->gte($refundBy),
        ));
    }

    /**
     * @param  callable(PendingRequest): Response  $request
     * @return array<string, mixed>
     */
    private function send(callable $request): array
    {
        $key = (string) config('services.xendit.secret_key');
        if ($key === '') {
            throw new PaymentGatewayException('XENDIT_SECRET_KEY belum diisi.');
        }

        try {
            $response = $request(Http::baseUrl(rtrim((string) config('services.xendit.base_url'), '/'))
                ->withBasicAuth($key, '')
                ->acceptJson()
                ->connectTimeout(5)
                ->timeout(20));
        } catch (ConnectionException $e) {
            throw new PaymentGatewayException('Xendit tidak bisa dihubungi.', previous: $e);
        }

        if ($response->failed()) {
            throw new PaymentGatewayException(
                "Xendit menjawab {$response->status()}: {$response->json('error_code')}",
                isRefused: in_array($response->status(), self::REFUSED, true),
            );
        }

        return $response->json() ?? [];
    }
}
