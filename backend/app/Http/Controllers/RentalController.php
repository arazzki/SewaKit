<?php

namespace App\Http\Controllers;

use App\Enums\RentalStatus;
use App\Http\Requests\StoreRentalRequest;
use App\Http\Resources\RentalResource;
use App\Models\Rental;
use App\Services\RentalBookingService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Fitur 7: pengajuan dan persetujuan sewa. */
class RentalController extends Controller
{
    public function __construct(private readonly RentalBookingService $bookings) {}

    /** Sewa milik pengguna, sebagai penyewa (default) atau pemilik. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'role' => ['nullable', Rule::in(['renter', 'owner'])],
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::enum(RentalStatus::class)],
        ]);
        $column = ($filters['role'] ?? 'renter') === 'owner' ? 'owner_id' : 'renter_id';

        return RentalResource::collection(
            Rental::with(['owner', 'renter'])
                ->where($column, $request->user()->id)
                ->when($filters['status'] ?? null, fn (Builder $query, array $statuses) => $query->whereIn('status', $statuses))
                ->latest()
                ->latest('id')
                ->paginate(15)
                ->withQueryString()
        );
    }

    /** Jadwal terisi untuk kalender barang. Publik, jadi tanpa data penyewa. */
    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate(['item_id' => ['required', 'integer', 'min:1']]);

        $slots = Rental::blocking()
            ->where('item_id', $validated['item_id'])
            ->whereDate('end_date', '>=', CarbonImmutable::today(StoreRentalRequest::TIMEZONE)->toDateString())
            ->orderBy('start_date')
            ->get()
            ->map(fn (Rental $rental) => [
                'startDate' => $rental->start_date->toDateString(),
                'endDate' => $rental->end_date->toDateString(),
                'status' => $rental->status->value,
            ]);

        return response()->json(['data' => $slots]);
    }

    public function store(StoreRentalRequest $request): JsonResponse
    {
        $rental = $this->bookings->request(
            $request->user(),
            $request->item(),
            $request->validated('start_date'),
            $request->validated('end_date'),
            $request->codAt(),
            $request->validated('cod_location'),
            $request->validated('purpose_note'),
        );

        return (new RentalResource($rental))->response()->setStatusCode(201);
    }

    public function show(Rental $rental): RentalResource
    {
        Gate::authorize('view', $rental);

        return new RentalResource($rental);
    }

    public function approve(Rental $rental): RentalResource
    {
        Gate::authorize('decide', $rental);

        return new RentalResource($this->bookings->approve($rental->id));
    }

    public function reject(Request $request, Rental $rental): RentalResource
    {
        Gate::authorize('decide', $rental);
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);

        return new RentalResource($this->bookings->reject($rental->id, $validated['reason'] ?? null));
    }
}
