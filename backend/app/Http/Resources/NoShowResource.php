<?php

namespace App\Http\Resources;

use App\Enums\RentalStatus;
use App\Models\Rental;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Laporan tidak hadir untuk Admin. @mixin Rental */
class NoShowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'itemName' => $this->item_name,
            'renterName' => $this->renter->name,
            'ownerName' => $this->owner->name,
            'rentalCost' => $this->rental_cost,
            'depositAmount' => $this->deposit_amount,
            'codLocation' => $this->cod_location,
            'codAt' => $this->cod_at->toIso8601String(),
            'status' => $this->status->value,
            // Null: tidak ada laporan, dialihkan sistem karena serah terimanya menggantung.
            // Setelah diputuskan, isinya pihak yang dinyatakan absen.
            'reportedParty' => $this->no_show_party,
            'notes' => $this->cancel_reason,
            'hasPhoto' => $this->no_show_photo_path !== null,
            'objection' => $this->no_show_objection,
            'renterCheckedItem' => $this->handover?->pickupChecklist !== null,
            'needsDecision' => $this->status === RentalStatus::LAPORAN_NO_SHOW,
            'resolutionNote' => $this->no_show_resolution_note,
        ];
    }
}
