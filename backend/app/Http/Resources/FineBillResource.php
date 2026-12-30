<?php

namespace App\Http\Resources;

use App\Models\FineBill;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FineBill */
class FineBillResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rentalId' => $this->rental_id,
            'itemName' => $this->rental->item_name,
            'renterName' => $this->rental->renter->name,
            'ownerName' => $this->rental->owner->name,
            'amount' => $this->amount,
            'status' => $this->status,
            'invoiceUrl' => $this->status === FineBill::STATUS_UNPAID ? $this->invoice_url : null,
            'paidAt' => $this->paid_at?->toIso8601String(),
            'waiveReason' => $this->waive_reason,
            'waivedAt' => $this->waived_at?->toIso8601String(),
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
