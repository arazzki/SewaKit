<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\XenditPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class PaymentController extends Controller
{
    public function __construct(private readonly XenditPaymentService $xendit)
    {
    }

    public function createInvoice(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rental_id' => ['required', 'integer', 'min:1'],
            'rental_amount' => ['required', 'integer', 'min:0'],
            'deposit_amount' => ['required', 'integer', 'min:0'],
            'payer_email' => ['required', 'email'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $totalAmount = Payment::calculateTotal(
            (int) $validated['rental_amount'],
            (int) $validated['deposit_amount']
        );

        if ($totalAmount <= 0) {
            return response()->json([
                'message' => 'Total pembayaran harus lebih dari 0.',
            ], 422);
        }

        $now = now();
        $expiredAt = Payment::defaultExpiredAt($now);
        $externalId = 'sewakit-pay-' . $validated['rental_id'] . '-' . Str::lower(Str::random(8));

        $payment = Payment::create([
            'rental_id' => (int) $validated['rental_id'],
            'external_id' => $externalId,
            'rental_amount' => (int) $validated['rental_amount'],
            'deposit_amount' => (int) $validated['deposit_amount'],
            'total_amount' => $totalAmount,
            'refunded_amount' => 0,
            'status' => Payment::STATUS_PENDING,
            'expired_at' => $expiredAt,
        ]);

        try {
            $invoice = $this->xendit->createInvoice(
                $payment,
                $validated['payer_email'],
                $validated['description'] ?? "Pembayaran sewa & deposit SewaKit #{$validated['rental_id']}"
            );

            $payment->update([
                'xendit_invoice_id' => $invoice['id'] ?? null,
                'invoice_url' => $invoice['invoice_url'] ?? null,
                'xendit_payload' => $invoice,
            ]);

            return response()->json([
                'message' => 'Invoice Xendit berhasil dibuat.',
                'data' => $payment->fresh(),
            ], 201);
        } catch (Throwable $e) {
            $payment->update(['status' => Payment::STATUS_FAILED]);

            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }
    }

    public function handleWebhook(Request $request): JsonResponse
    {
        $callbackToken = $request->header('x-callback-token');
        if (! $this->xendit->isValidCallbackToken($callbackToken)) {
            return response()->json(['message' => 'Invalid callback token.'], 401);
        }

        $payload = $request->all();
        $externalId = $payload['external_id'] ?? null;
        $xenditStatus = strtoupper((string) ($payload['status'] ?? ''));

        if (! $externalId) {
            return response()->json(['message' => 'external_id tidak ditemukan.'], 422);
        }

        $payment = Payment::where('external_id', $externalId)->first();
        if (! $payment) {
            return response()->json(['message' => 'Data pembayaran tidak ditemukan.'], 404);
        }

        DB::transaction(function () use ($payment, $xenditStatus, $payload): void {
            if (in_array($payment->status, [Payment::STATUS_PAID, Payment::STATUS_REFUNDED], true) && $xenditStatus !== 'PAID') {
                $payment->update(['xendit_payload' => $payload]);
                return;
            }

            if ($xenditStatus === 'PAID' || $xenditStatus === 'SETTLED') {
                $payment->update([
                    'status' => Payment::STATUS_PAID,
                    'paid_at' => $payment->paid_at ?? now(),
                    'xendit_payload' => $payload,
                ]);
            } elseif ($xenditStatus === 'EXPIRED') {
                if ($payment->status === Payment::STATUS_PENDING) {
                    $payment->update([
                        'status' => Payment::STATUS_EXPIRED,
                        'xendit_payload' => $payload,
                    ]);
                }
            } else {
                $payment->update(['xendit_payload' => $payload]);
            }
        });

        return response()->json(['message' => 'Webhook diproses.']);
    }

    public function refund(Request $request, int $paymentId): JsonResponse
    {
        $payment = Payment::findOrFail($paymentId);

        if ($payment->status !== Payment::STATUS_PAID) {
            return response()->json([
                'message' => 'Refund hanya bisa dilakukan untuk pembayaran berstatus PAID.',
            ], 422);
        }

        $remaining = (int) $payment->total_amount - (int) $payment->refunded_amount;
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:1', "max:{$remaining}"],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        try {
            $refundData = $this->xendit->createRefund(
                $payment,
                (int) $validated['amount'],
                $validated['reason']
            );

            $newRefunded = (int) $payment->refunded_amount + (int) $validated['amount'];
            $newStatus = $newRefunded >= (int) $payment->total_amount
                ? Payment::STATUS_REFUNDED
                : Payment::STATUS_PAID;

            $payment->update([
                'refunded_amount' => $newRefunded,
                'status' => $newStatus,
                'xendit_payload' => $refundData,
            ]);

            return response()->json([
                'message' => 'Pengembalian dana (refund) berhasil diproses.',
                'data' => $payment->fresh(),
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 502);
        }
    }

    public function show(int $paymentId): JsonResponse
    {
        $payment = Payment::findOrFail($paymentId);

        if ($payment->isExpiredNow()) {
            $payment->update(['status' => Payment::STATUS_EXPIRED]);
            $payment->refresh();
        }

        return response()->json(['data' => $payment]);
    }
}