<?php

namespace App\Http\Resources;

use App\Enums\RentalStatus;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Rental */
class RentalResource extends JsonResource
{
    /** Kontak kedua pihak baru dibuka setelah pesanan lunas. */
    private const CONTACT_STATUSES = [
        RentalStatus::SIAP_COD,
        RentalStatus::LAPORAN_NO_SHOW,
        RentalStatus::DISEWA,
        RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN,
        RentalStatus::SENGKETA,
        RentalStatus::SELESAI,
    ];

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'itemId' => $this->item_id,
            'itemName' => $this->item_name,
            'ownerId' => $this->owner_id,
            'ownerName' => $this->owner->name,
            'ownerRating' => $this->owner->reputation(),
            'renterId' => $this->renter_id,
            'renterName' => $this->renter->name,
            'renterRating' => $this->renter->reputation(),
            'viewerRole' => $this->partyOf($request->user()),
            'startDate' => $this->start_date->toDateString(),
            'endDate' => $this->end_date->toDateString(),
            'totalDays' => $this->total_days,
            'rentalCost' => $this->rental_cost,
            'depositAmount' => $this->deposit_amount,
            'fineLimit' => $this->fine_limit,
            'codLocation' => $this->cod_location,
            'codAt' => $this->cod_at->toIso8601String(),
            'codProposal' => $this->cod_proposed_by === null ? null : [
                'by' => $this->cod_proposed_by,
                'location' => $this->cod_proposed_location,
                'codAt' => $this->cod_proposed_at->toIso8601String(),
                'note' => $this->cod_proposal_note,
            ],
            'canChangeCod' => $this->canChangeCod(),
            'purposeNote' => $this->purpose_note,
            'status' => $this->status->value,
            'holdExpiresAt' => $this->hold_expires_at->toIso8601String(),
            'paymentExpiresAt' => $this->payment_expires_at?->toIso8601String(),
            'paidAt' => $this->paid_at?->toIso8601String(),
            'rejectReason' => $this->reject_reason,
            'cancelledBy' => $this->cancelled_by,
            'cancelReason' => $this->cancel_reason,
            'cancelledAt' => $this->cancelled_at?->toIso8601String(),
            'noShowParty' => $this->no_show_party,
            'noShowDeadlineAt' => $this->no_show_deadline_at?->toIso8601String(),
            'noShowDisputedAt' => $this->no_show_disputed_at?->toIso8601String(),
            'noShowObjection' => $this->no_show_objection,
            'noShowResolutionNote' => $this->no_show_resolution_note,
            'hasNoShowPhoto' => $this->no_show_photo_path !== null,
            'refundAmount' => $this->refund_amount,
            'ownerCompensation' => $this->owner_compensation,
            'createdAt' => $this->created_at->toIso8601String(),
            'contact' => in_array($this->status, self::CONTACT_STATUSES, true)
                ? ['owner' => $this->contact($this->owner), 'renter' => $this->contact($this->renter)]
                : null,
        ];
    }

    private function contact(User $user): array
    {
        return ['name' => $user->name, 'email' => $user->email, 'phone' => $user->phone];
    }
}
