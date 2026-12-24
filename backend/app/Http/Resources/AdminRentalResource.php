<?php

namespace App\Http\Resources;

use App\Models\Rental;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Baris sewa di dashboard admin. RentalResource tidak dipakai karena isinya
 * tergantung pembacanya penyewa atau pemilik.
 *
 * @mixin Rental
 */
class AdminRentalResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'itemName' => $this->item_name,
            'renterName' => $this->renter->name,
            'renterNim' => $this->renter->nim,
            'ownerName' => $this->owner->name,
            'codLocation' => $this->cod_location,
            'total' => $this->rental_cost + $this->deposit_amount,
            'status' => $this->status->value,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
