<?php

namespace App\Http\Controllers;

use App\Http\Resources\RentalResource;
use App\Models\Rental;
use App\Services\RentalCancellationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Fitur 8: pembatalan dan no-show. */
class RentalCancellationController extends Controller
{
    public function __construct(private readonly RentalCancellationService $cancellations) {}

    public function preview(Request $request, Rental $rental): JsonResponse
    {
        Gate::authorize('view', $rental);
        $settlement = $this->cancellations->preview($rental, $request->user());

        return response()->json(['data' => [
            'refundAmount' => $settlement->refundAmount,
            'ownerCompensation' => $settlement->ownerCompensation,
        ]]);
    }

    public function cancel(Request $request, Rental $rental): RentalResource
    {
        Gate::authorize('view', $rental);
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);

        return new RentalResource(
            $this->cancellations->cancel($rental->id, $request->user(), $validated['reason'] ?? null)
        );
    }

    public function noShow(Request $request, Rental $rental): RentalResource
    {
        Gate::authorize('view', $rental);
        $validated = $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'notes' => ['nullable', 'string', 'max:500'],
        ], [
            'photo.required' => 'Foto lokasi COD wajib dilampirkan.',
            'photo.image' => 'Lampiran harus berupa gambar.',
            'photo.mimes' => 'Foto harus berformat JPG, PNG, atau WebP.',
            'photo.max' => 'Ukuran foto maksimal 2 MB.',
        ]);

        return new RentalResource($this->cancellations->reportNoShow(
            $rental->id,
            $request->user(),
            $request->file('photo'),
            $validated['notes'] ?? null,
        ));
    }
}
