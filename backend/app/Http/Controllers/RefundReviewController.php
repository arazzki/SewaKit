<?php

namespace App\Http\Controllers;

use App\Http\Resources\FailedRefundResource;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 9: pengembalian dana yang ditolak Xendit. Rute-nya sudah dibatasi untuk admin. */
class RefundReviewController extends Controller
{
    private const PER_PAGE = 20;

    public function __construct(private readonly PaymentService $payments) {}

    public function index(): AnonymousResourceCollection
    {
        return FailedRefundResource::collection(Payment::whereNotNull('refund_error')
            ->with('rental.renter')
            ->orderBy('updated_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    public function retry(Request $request, Payment $payment): FailedRefundResource
    {
        return new FailedRefundResource($this->payments->retryRefund($payment, $request->user()));
    }

    /** Body: { note } */
    public function manual(Request $request, Payment $payment): FailedRefundResource
    {
        $validated = $request->validate(
            ['note' => ['required', 'string', 'max:500']],
            ['note.required' => 'Tulis cara uangnya dikirim, misalnya bank dan tanggalnya.'],
        );

        return new FailedRefundResource($this->payments->refundManually($payment, $request->user(), $validated['note']));
    }
}
