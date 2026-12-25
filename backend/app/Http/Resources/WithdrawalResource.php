<?php

namespace App\Http\Resources;

use App\Models\Withdrawal;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Berisi nomor rekening lengkap, jadi hanya untuk pemilik saldo dan Admin.
 *
 * @mixin Withdrawal
 */
class WithdrawalResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'ownerName' => $this->whenLoaded('owner', fn () => $this->owner->name),
            'amount' => $this->amount,
            'bankName' => $this->bank_name,
            'accountNumber' => $this->account_number,
            'accountName' => $this->account_name,
            'status' => $this->status,
            'notes' => $this->notes,
            'rejectReason' => $this->reject_reason,
            'createdAt' => $this->created_at->toIso8601String(),
            'processedAt' => $this->processed_at?->toIso8601String(),
        ];
    }
}
