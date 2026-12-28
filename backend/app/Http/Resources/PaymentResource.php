<?php

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rentalId' => $this->rental_id,
            'status' => $this->status,
            'rentalAmount' => $this->rental_amount,
            'depositAmount' => $this->deposit_amount,
            'totalAmount' => $this->total_amount,
            'invoiceUrl' => $this->status === Payment::STATUS_PENDING ? $this->invoice_url : null,
            'paidAt' => $this->paid_at?->toIso8601String(),
            'refundedAmount' => (int) $this->refunded_amount,
            'refundStatus' => $this->refundStatus(),
            'refundNote' => $this->refund_note,
        ];
    }

    /** FAILED: perlu Admin. MANUAL: dikirim Admin di luar Xendit. SENT: diterima Xendit. PENDING: segera dikirim. */
    private function refundStatus(): ?string
    {
        return match (true) {
            $this->refund_error !== null => 'FAILED',
            $this->refund_note !== null => 'MANUAL',
            $this->refunded_amount > 0 => 'SENT',
            $this->refundDue() > 0 => 'PENDING',
            default => null,
        };
    }
}
