<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreRentalRequest;
use App\Http\Resources\RentalResource;
use App\Models\Rental;
use App\Services\CodProposalService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Fitur 7: usulan titik dan jam COD. */
class CodProposalController extends Controller
{
    public function __construct(private readonly CodProposalService $proposals) {}

    /** Tanggalnya selalu tanggal mulai sewa. Body: { cod_location, cod_time, note? } */
    public function store(Request $request, Rental $rental): RentalResource
    {
        Gate::authorize('view', $rental);
        $validated = $request->validate([
            'cod_location' => ['required', ...Rental::COD_LOCATION_RULES],
            'cod_time' => ['required', 'date_format:H:i'],
            'note' => ['nullable', 'string', 'max:300'],
        ], [
            ...Rental::COD_LOCATION_MESSAGES,
            'cod_time.required' => 'Waktu COD wajib diisi.',
            'cod_time.date_format' => 'Waktu COD harus berformat JJ:MM.',
            'note.max' => 'Pesan maksimal 300 karakter.',
        ]);

        return new RentalResource($this->proposals->propose(
            $rental->id,
            $request->user(),
            $validated['cod_location'],
            CarbonImmutable::parse("{$rental->start_date->toDateString()} {$validated['cod_time']}", StoreRentalRequest::TIMEZONE),
            $validated['note'] ?? null,
        ));
    }

    public function accept(Request $request, Rental $rental): RentalResource
    {
        return new RentalResource($this->proposals->accept($rental->id, $request->user(), ...$this->seen($request, $rental)));
    }

    public function decline(Request $request, Rental $rental): RentalResource
    {
        return new RentalResource($this->proposals->decline($rental->id, $request->user(), ...$this->seen($request, $rental)));
    }

    /**
     * Usulan yang sedang dijawab. Body: { cod_location, cod_at }
     *
     * @return array{string, CarbonImmutable}
     */
    private function seen(Request $request, Rental $rental): array
    {
        Gate::authorize('view', $rental);
        $validated = $request->validate([
            'cod_location' => ['required', 'string'],
            'cod_at' => ['required', 'date'],
        ]);

        return [$validated['cod_location'], CarbonImmutable::parse($validated['cod_at'])];
    }
}
