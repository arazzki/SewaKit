<?php

namespace App\Services;

use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class XenditPaymentService
{
    private string $secretKey;
    private string $callbackToken;
    private string $baseUrl;
    private string $successRedirectUrl;
    private string $failureRedirectUrl;

    public function __construct()
    {
        $this->secretKey = (string) config('services.xendit.secret_key');
        $this->callbackToken = (string) config('services.xendit.callback_token');
        $this->baseUrl = rtrim((string) config('services.xendit.base_url', 'https://api.xendit.co'), '/');
        $this->successRedirectUrl = (string) config('services.xendit.success_redirect_url');
        $this->failureRedirectUrl = (string) config('services.xendit.failure_redirect_url');
    }

    public function isValidCallbackToken(?string $headerToken): bool
    {
        if ($this->callbackToken === '' || empty($headerToken)) {
            return false;
        }

        return hash_equals($this->callbackToken, $headerToken);
    }

    public function createInvoice(Payment $payment, string $payerEmail, string $description): array
    {
        if ($this->secretKey === '') {
            throw new RuntimeException('XENDIT_SECRET_KEY belum diatur.');
        }

        $response = Http::withBasicAuth($this->secretKey, '')
            ->timeout(20)
            ->post("{$this->baseUrl}/v2/invoices", [
                'external_id' => $payment->external_id,
                'amount' => (int) $payment->total_amount,
                'payer_email' => $payerEmail,
                'description' => $description,
                'invoice_duration' => Payment::INVOICE_DURATION_SECONDS,
                'success_redirect_url' => $this->successRedirectUrl,
                'failure_redirect_url' => $this->failureRedirectUrl,
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Gagal membuat invoice Xendit: ' . $response->body());
        }

        return $response->json();
    }

    public function createRefund(Payment $payment, int $amount, string $reason): array
    {
        if ($this->secretKey === '') {
            throw new RuntimeException('XENDIT_SECRET_KEY belum diatur.');
        }

        if (empty($payment->xendit_invoice_id)) {
            throw new RuntimeException('xendit_invoice_id tidak tersedia untuk refund.');
        }

        $response = Http::withBasicAuth($this->secretKey, '')
            ->timeout(20)
            ->post("{$this->baseUrl}/refunds", [
                'invoice_id' => $payment->xendit_invoice_id,
                'amount' => $amount,
                'reason' => $reason,
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Gagal memproses refund Xendit: ' . $response->body());
        }

        return $response->json();
    }
}