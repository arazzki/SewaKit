<?php

namespace App\Http\Controllers;

use App\Enums\HandoverStatus;
use App\Http\Requests\HandoverChecklistRequest;
use App\Http\Resources\HandoverResource;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Services\HandoverService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Fitur 6: Serah Terima dan Pengembalian (PIC: Rayvan).
 *
 * Semua endpoint butuh login dan hanya bisa diakses penyewa atau pemilik
 * dari serah terima tersebut. Untuk orang lain, serah terima dianggap tidak ada (404).
 */
class HandoverController extends Controller
{
    /** Batas salah memasukkan kode serah terima sebelum dikunci sementara. */
    public const MAX_CODE_ATTEMPTS = 5;

    public const CODE_LOCK_SECONDS = 900;

    public function __construct(private readonly HandoverService $handovers) {}

    /** GET /api/handovers?status=DISEWA&role=PEMILIK */
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', Rule::enum(HandoverStatus::class)],
            'role' => ['nullable', Rule::in([Handover::ROLE_RENTER, Handover::ROLE_OWNER])],
        ]);
        $user = $request->user();

        $handovers = Handover::query()
            ->involving($user)
            ->when($validated['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($validated['role'] ?? null, fn ($q, $role) => $q->where(
                $role === Handover::ROLE_RENTER ? 'renter_id' : 'owner_id',
                $user->id,
            ))
            ->with(['owner', 'renter', 'item', 'rental.fineBill', 'pickupChecklist.photos', 'returnChecklist.photos'])
            ->orderByRaw("CASE WHEN status IN ('SELESAI', 'SENGKETA') THEN 1 ELSE 0 END")
            ->orderBy('start_date')
            ->get();

        return HandoverResource::collection($handovers);
    }

    /** GET /api/handovers/{handover} */
    public function show(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($handover->load(['owner', 'renter', 'item', 'rental.fineBill', 'pickupChecklist.photos', 'returnChecklist.photos']));
    }

    /** POST /api/handovers/{handover}/pickup/checklist (penyewa) */
    public function pickupChecklist(HandoverChecklistRequest $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($this->handovers->submitPickupChecklist(
            $handover, $request->user(), $request->entries(), $request->validated('general_note'), $request->photos(),
        ));
    }

    /** POST /api/handovers/{handover}/pickup/confirm (pemilik), body: { code } */
    public function confirmPickup(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);
        $validated = $request->validate(
            ['code' => ['required', 'digits:6']],
            ['code.digits' => 'Kode serah terima terdiri dari 6 angka.'],
        );

        $key = "handover-code:{$handover->id}";
        if (RateLimiter::tooManyAttempts($key, self::MAX_CODE_ATTEMPTS)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);
            abort(429, "Terlalu banyak kode salah. Coba lagi dalam {$minutes} menit.");
        }

        try {
            $result = $this->handovers->confirmPickup($handover, $request->user(), $validated['code']);
        } catch (HttpException $e) {
            if ($e->getStatusCode() === 422) {
                RateLimiter::hit($key, self::CODE_LOCK_SECONDS);
            }

            throw $e;
        }

        RateLimiter::clear($key);

        return new HandoverResource($result);
    }

    /** POST /api/handovers/{handover}/return/claim (penyewa) */
    public function claimReturn(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($this->handovers->claimReturn($handover, $request->user()));
    }

    /** POST /api/handovers/{handover}/return/deny (pemilik) */
    public function denyReturn(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($this->handovers->denyReturn($handover, $request->user()));
    }

    /** POST /api/handovers/{handover}/return/checklist (pemilik) */
    public function returnChecklist(HandoverChecklistRequest $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($this->handovers->submitReturnChecklist(
            $handover, $request->user(), $request->entries(), $request->validated('general_note'), $request->photos(),
        ));
    }

    /** POST /api/handovers/{handover}/return/confirm (penyewa) */
    public function confirmReturn(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);

        return new HandoverResource($this->handovers->confirmReturn($handover, $request->user()));
    }

    /** POST /api/handovers/{handover}/return/dispute (penyewa), body: { reason } */
    public function dispute(Request $request, Handover $handover): HandoverResource
    {
        $this->ensureParty($request, $handover);
        $validated = $request->validate(
            ['reason' => ['required', 'string', 'min:10', 'max:1000']],
            ['reason.required' => 'Tulis alasan keberatan.', 'reason.min' => 'Alasan keberatan minimal 10 karakter.'],
        );

        return new HandoverResource($this->handovers->dispute($handover, $request->user(), trim($validated['reason'])));
    }

    /** GET /api/handovers/{handover}/photos/{photo} */
    public function photo(Request $request, Handover $handover, HandoverPhoto $photo): StreamedResponse
    {
        // Admin perlu melihat bukti untuk memutuskan sengketa, tetapi hanya untuk yang disengketakan.
        if ($handover->disputed_at === null || ! $request->user()->can('admin')) {
            $this->ensureParty($request, $handover);
        }
        abort_unless($photo->checklist?->handover_id === $handover->id, 404, 'Foto tidak ditemukan.');
        abort_unless(Storage::disk(HandoverPhoto::DISK)->exists($photo->path), 404, 'Foto tidak ditemukan.');

        return Storage::disk(HandoverPhoto::DISK)->response($photo->path, $photo->original_name);
    }

    private function ensureParty(Request $request, Handover $handover): void
    {
        abort_if($handover->roleOf($request->user()) === null, 404, 'Serah terima tidak ditemukan.');
    }
}
