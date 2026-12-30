<?php

namespace App\Http\Resources;

use App\Enums\HandoverStatus;
use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\HandoverPhoto;
use App\Services\HandoverService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk data mengikuti HandoverRental di frontend/src/data/dummyHandovers.ts.
 *
 * Kode serah terima hanya dikirim ke penyewa: pemilik harus memintanya
 * langsung saat bertemu, itulah bukti barang benar-benar sudah diterima.
 *
 * @mixin Handover
 */
class HandoverResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $role = $this->roleOf($request->user());

        return [
            'id' => $this->id,
            'rentalId' => $this->rental_id,
            'itemId' => $this->item?->slug,
            'itemName' => $this->item_name,
            'myRole' => $role,
            'renterName' => $this->renter?->name,
            'renterNim' => $this->renter?->nim,
            'ownerName' => $this->owner?->name,
            'ownerNim' => $this->owner?->nim,
            'startDate' => $this->start_date->toDateString(),
            'endDate' => $this->end_date->toDateString(),
            'codLocation' => $this->cod_location,
            'codTime' => $this->cod_time,
            'depositAmount' => $this->deposit_amount,
            'fineLimit' => $this->fine_limit,
            'handoverCode' => $role === Handover::ROLE_RENTER ? $this->code : null,
            'components' => $this->components,
            'status' => $this->status->value,
            'statusLabel' => $this->status->label(),
            'pickupChecklist' => $this->checklist($this->whenLoaded('pickupChecklist')),
            'returnChecklist' => $this->checklist($this->whenLoaded('returnChecklist')),
            'returnLateDays' => $this->late_days,
            'lateFine' => $this->late_fine,
            'damageFine' => $this->damage_fine,
            'fineAmount' => $this->fine(),
            'depositRefund' => $this->depositRefund(),
            'fineBill' => $this->fineBill(),
            'disputeReason' => $this->dispute_reason,
            'resolutionNote' => $this->resolution_note,
            'pickedUpAt' => $this->picked_up_at?->toIso8601String(),
            'returnedAt' => $this->returned_at?->toIso8601String(),
            'returnClaimedAt' => $this->return_claimed_at?->toIso8601String(),
            'returnClaimDeniedAt' => $this->return_claim_denied_at?->toIso8601String(),
            'hasActiveReturnClaim' => $this->hasActiveReturnClaim(),
            // Data contoh HandoverSeeder tidak punya baris sewa dan tidak pernah selesai otomatis.
            'confirmDeadlineAt' => $this->status === HandoverStatus::MenungguKonfirmasiPengembalian && $this->rental !== null
                ? $this->returned_at?->addHours(HandoverService::CONFIRM_HOURS)->toIso8601String()
                : null,
            'completedAt' => $this->completed_at?->toIso8601String(),
            'disputedAt' => $this->disputed_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed>|null */
    private function fineBill(): ?array
    {
        $bill = $this->rental?->fineBill;

        return $bill === null ? null : [
            'id' => $bill->id,
            'amount' => $bill->amount,
            'status' => $bill->status,
            'waiveReason' => $bill->waive_reason,
        ];
    }

    /** @return array<string, mixed>|null */
    private function checklist(mixed $checklist): ?array
    {
        if (! $checklist instanceof HandoverChecklist) {
            return null;
        }

        return [
            'filledBy' => $checklist->stage === HandoverChecklist::STAGE_PICKUP ? Handover::ROLE_RENTER : Handover::ROLE_OWNER,
            'entries' => array_map(fn (array $entry) => [
                'componentId' => $entry['component_id'],
                'condition' => $entry['condition'],
                'note' => $entry['note'] ?? '',
            ], $checklist->entries ?? []),
            'generalNote' => $checklist->general_note ?? '',
            'photos' => $checklist->photos->map(fn (HandoverPhoto $photo) => [
                'id' => $photo->id,
                'name' => $photo->original_name,
                'url' => route('handovers.photos.show', [$this->resource, $photo]),
            ])->values()->all(),
            'filledAt' => $checklist->created_at?->toIso8601String(),
        ];
    }
}
