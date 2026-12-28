<?php

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class FailedRefundResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rentalId' => $this->rental_id,
            'itemName' => $this->rental->item_name,
            // Kontak dipakai Admin untuk menanyakan rekening tujuan.
            'renterName' => $this->rental->renter->name,
            'renterEmail' => $this->rental->renter->email,
            'renterPhone' => $this->rental->renter->phone,
            'amount' => $this->refundDue(),
            'reason' => $this->refund_error,
        ];
    }
}
