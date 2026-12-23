<?php

namespace App\Http\Resources;

use App\Models\Notification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Notification */
class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'title' => $this->title,
            'message' => $this->message,
            'rentalId' => $this->rental_id,
            'time' => $this->created_at->locale('id')->diffForHumans(),
            'createdAt' => $this->created_at->toIso8601String(),
            'isRead' => $this->is_read,
        ];
    }
}
