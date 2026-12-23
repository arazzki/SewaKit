<?php

namespace App\Http\Resources;

use App\Models\Review;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Review */
class ReviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'itemId' => $this->item_id,
            'userId' => $this->reviewer_id,
            'user' => $this->reviewer->name,
            'revieweeId' => $this->reviewee_id,
            'reviewerRole' => $this->reviewer_role,
            'rating' => $this->rating,
            'date' => $this->created_at->timezone(NotificationService::TIMEZONE)->locale('id')->translatedFormat('j M Y'),
            'createdAt' => $this->created_at->toIso8601String(),
            'comment' => $this->comment,
            'image' => $this->image_path ? Storage::disk('public')->url($this->image_path) : null,
            'helpful' => (int) $this->helpful_voters_count,
            'ownerReply' => $this->reply,
            'canReply' => $this->reply === null && $request->user()?->id === $this->reviewee_id,
            'repliedAt' => $this->replied_at?->toIso8601String(),
        ];
    }
}
