<?php

namespace App\Http\Controllers;

use App\Enums\RentalStatus;
use App\Http\Requests\StoreRentalRequest;
use App\Http\Resources\RentalResource;
use App\Models\Item;
use App\Models\Rental;
use App\Services\RentalBookingService;
use App\Services\RentalItemSchedule;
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
    public function __construct(
        private readonly RentalBookingService $bookings,
        private readonly RentalItemSchedule $schedule,
    ) {}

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
            Rental::with([
                'owner' => fn ($query) => $query->withReputation(),
                'renter' => fn ($query) => $query->withReputation(),
                'handover.pickupChecklist',
            ])
                ->where($column, $request->user()->id)
                ->when($filters['status'] ?? null, fn (Builder $query, array $statuses) => $query->whereIn('status', $statuses))
                ->latest()
                ->latest('id')
                ->paginate(15)
                ->withQueryString()
        );
    }

    /** Tanggal yang semua unitnya terpakai, sampai setahun ke depan. Publik, jadi tanpa data penyewa. */
    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate(['item' => ['required', 'string', 'max:255']]);
        $item = Item::active()->firstWhere('slug', $validated['item']) ?? abort(404, 'Barang tidak ditemukan.');
        $today = CarbonImmutable::today(StoreRentalRequest::TIMEZONE);

        return response()->json(['data' => array_map(
            fn (array $period) => ['startDate' => $period['start'], 'endDate' => $period['end'], 'status' => $period['status']],
            $this->schedule->fullPeriods($item, $today->toDateString(), $today->addYear()->toDateString()),
        )]);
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
