<?php

namespace App\Http\Controllers;

use App\Enums\HandoverStatus;
use App\Http\Resources\HandoverResource;
use App\Models\Handover;
use App\Services\HandoverService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 10: sengketa yang diputuskan Admin. Rute-nya sudah dibatasi untuk admin. */
class DisputeController extends Controller
{
    private const PER_PAGE = 20;

    /** Yang belum diputuskan tampil lebih dulu, mulai dari yang paling lama menunggu. */
    public function index(): AnonymousResourceCollection
    {
        return HandoverResource::collection(Handover::query()
            ->whereNotNull('disputed_at')
            ->with(['owner', 'renter', 'item', 'rental.fineBill', 'pickupChecklist.photos', 'returnChecklist.photos'])
            ->orderByRaw('CASE WHEN status = ? THEN 0 ELSE 1 END', [HandoverStatus::Sengketa->value])
            ->orderBy('disputed_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    /** Body: { fine_amount, note } */
    public function resolve(Request $request, Handover $handover, HandoverService $handovers): HandoverResource
    {
        $validated = $request->validate([
            'fine_amount' => ['required', 'integer', 'min:0', "max:{$handover->fine_limit}"],
            'note' => ['required', 'string', 'max:1000'],
        ], [
            'fine_amount.required' => 'Isi nominal denda. Tulis 0 kalau tidak ada denda.',
            'fine_amount.integer' => 'Nominal denda harus berupa angka bulat.',
            'fine_amount.min' => 'Nominal denda tidak boleh negatif.',
            'fine_amount.max' => 'Denda tidak boleh melebihi batas denda sewa ini.',
            'note.required' => 'Tulis alasan keputusan.',
        ]);

        return new HandoverResource($handovers->resolveDispute(
            $handover, $request->user(), (int) $validated['fine_amount'], $validated['note'],
        ));
    }
}
