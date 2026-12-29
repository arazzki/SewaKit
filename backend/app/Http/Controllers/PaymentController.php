<?php

namespace App\Http\Controllers;

use App\Http\Resources\PaymentResource;
use App\Models\FineBill;
use App\Models\Payment;
use App\Models\Rental;
use App\Services\FineBillService;
use App\Services\PaymentService;
use App\Services\XenditPaymentService;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Fitur 9: pembayaran lewat Xendit. */
class PaymentController extends Controller
{
    public function __construct(private readonly PaymentService $payments) {}

    public function invoice(Rental $rental): PaymentResource
    {
        Gate::authorize('pay', $rental);

        return new PaymentResource($this->payments->invoiceFor($rental));
    }

    /** Dipanggil saat penyewa kembali dari halaman Xendit. */
    public function check(Rental $rental): PaymentResource|JsonResponse
    {
        Gate::authorize('view', $rental);

        try {
            $payment = $this->payments->check($rental);
        } catch (LockTimeoutException) {
            return $this->busy();
        }

        return $payment === null ? response()->json(['data' => null]) : new PaymentResource($payment);
    }

    /** Dipanggil Xendit, bukan pengguna. Selain 2xx, Xendit akan mengirim ulang. */
    public function webhook(Request $request, XenditPaymentService $xendit, FineBillService $fines): JsonResponse
    {
        abort_unless($xendit->isValidWebhookToken($request->header('x-callback-token')), 401, 'Token webhook salah.');

        // Kabar refund dibungkus {event, data}; kabar tagihan langsung berisi tagihannya.
        $isRefund = str_starts_with((string) $request->input('event'), 'refund.');
        $payment = Payment::where('external_id', (string) $request->input($isRefund ? 'data.reference_id' : 'external_id'))->first();
        if ($payment === null && ! $isRefund) {
            // Bukan pembayaran sewa, mungkin tagihan denda.
            $bill = FineBill::where('external_id', (string) $request->input('external_id'))->first();
            abort_if($bill === null, 404, 'Pembayaran tidak ditemukan.');
            $fines->applyInvoice($bill, $request->all());

            return response()->json(['message' => 'ok']);
        }
        abort_if($payment === null, 404, 'Pembayaran tidak ditemukan.');

        if ($isRefund) {
            if ($request->input('event') === 'refund.failed') {
                $this->payments->refundFailed($payment, (string) $request->input('data.failure_code', 'REFUND_FAILED'), $request->input('data.id'));
            }

            return response()->json(['message' => 'ok']);
        }

        try {
            $this->payments->applyInvoice($payment, $request->all());
        } catch (LockTimeoutException) {
            return $this->busy();
        }

        return response()->json(['message' => 'ok']);
    }

    private function busy(): JsonResponse
    {
        return response()->json(['message' => 'Pembayaran sedang diproses. Coba lagi sebentar.'], 503);
    }
}
