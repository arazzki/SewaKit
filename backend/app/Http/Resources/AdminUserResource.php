<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class AdminUserResource extends JsonResource
{
    /** Relasi yang harus dihitung lewat withCount atau loadCount. */
    public const COUNTS = ['items', 'ongoingRentalsAsOwner', 'ongoingRentalsAsRenter', 'unpaidFineBills'];

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'nim' => $this->nim,
            'email' => $this->email,
            'phone' => $this->phone,
            'rating' => $this->reputation(),
            'itemsCount' => $this->items_count,
            'ongoingRentals' => $this->ongoing_rentals_as_owner_count + $this->ongoing_rentals_as_renter_count,
            // Akun yang diblokir tidak bisa masuk untuk membayar tagihannya.
            'unpaidFines' => $this->unpaid_fine_bills_count,
            'createdAt' => $this->created_at?->toIso8601String(),
            'blockedAt' => $this->blocked_at?->toIso8601String(),
            'blockedReason' => $this->blocked_reason,
        ];
    }
}
