<?php

namespace App\Http\Controllers;

use App\Http\Resources\NoShowResource;
use App\Models\Rental;
use App\Services\NoShowService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/** Fitur 8: laporan tidak hadir yang diputuskan Admin. Rute-nya sudah dibatasi untuk admin. */
class NoShowReviewController extends Controller
{
    private const PER_PAGE = 20;

    /** Yang belum diputuskan tampil lebih dulu, mulai dari yang paling lama menunggu. */
    public function index(): AnonymousResourceCollection
    {
        return NoShowResource::collection(Rental::query()
            ->whereNotNull('no_show_disputed_at')
            ->with(['owner', 'renter', 'handover.pickupChecklist'])
            ->orderByRaw('CASE WHEN no_show_resolution_note IS NULL THEN 0 ELSE 1 END')
            ->orderBy('no_show_disputed_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    /** Body: { absent_party, note } */
    public function resolve(Request $request, Rental $rental, NoShowService $noShows): NoShowResource
    {
        $validated = $request->validate([
            'absent_party' => ['required', Rule::in([Rental::RENTER, Rental::OWNER])],
            'note' => ['required', 'string', 'max:1000'],
        ], [
            'absent_party.required' => 'Pilih siapa yang tidak hadir.',
            'absent_party.in' => 'Pilih siapa yang tidak hadir.',
            'note.required' => 'Tulis alasan keputusan.',
        ]);

        return new NoShowResource($noShows
            ->resolve($rental->id, $request->user(), $validated['absent_party'], $validated['note'])
            ->load(['owner', 'renter', 'handover.pickupChecklist']));
    }
}
