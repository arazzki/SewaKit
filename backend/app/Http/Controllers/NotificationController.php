<?php

namespace App\Http\Controllers;

use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class NotificationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'type' => ['nullable', Rule::in(Notification::TYPES)],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);
        $userId = $request->user()->id;

        $notifications = Notification::where('user_id', $userId)
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->latest()
            ->latest('id')
            ->paginate((int) ($filters['per_page'] ?? 20))
            ->withQueryString();

        return NotificationResource::collection($notifications)
            ->additional(['unreadCount' => $this->countUnread($userId)]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json(['unreadCount' => $this->countUnread($request->user()->id)]);
    }

    public function markAsRead(Request $request, int $notificationId): NotificationResource
    {
        $notification = $this->findOwned($request, $notificationId);
        $notification->update(['is_read' => true]);

        return new NotificationResource($notification);
    }

    public function markAllAsRead(Request $request): JsonResponse
    {
        $updated = Notification::where('user_id', $request->user()->id)
            ->where('is_read', false)
            ->update(['is_read' => true]);

        return response()->json([
            'message' => 'Semua notifikasi ditandai telah dibaca.',
            'updated' => $updated,
        ]);
    }

    public function destroy(Request $request, int $notificationId): Response
    {
        $this->findOwned($request, $notificationId)->delete();

        return response()->noContent();
    }

    /** Notifikasi milik orang lain diperlakukan seolah tidak ada (404). */
    private function findOwned(Request $request, int $notificationId): Notification
    {
        return Notification::where('user_id', $request->user()->id)->findOrFail($notificationId);
    }

    private function countUnread(int $userId): int
    {
        return Notification::where('user_id', $userId)->where('is_read', false)->count();
    }
}
