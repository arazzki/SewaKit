<?php

namespace App\Http\Controllers;

use App\Http\Resources\FineBillResource;
use App\Models\FineBill;
use App\Services\FineBillService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 10: tagihan denda yang belum lunas. Rute-nya sudah dibatasi untuk admin. */
class FineBillReviewController extends Controller
{
    private const PER_PAGE = 20;

    public function __construct(private readonly FineBillService $bills) {}

    /** Mulai dari yang paling lama. */
    public function index(): AnonymousResourceCollection
    {
        return FineBillResource::collection(FineBill::unpaid()
            ->with(['rental.owner', 'rental.renter'])
            ->orderBy('created_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    /** Body: { reason } */
    public function waive(Request $request, FineBill $bill): FineBillResource
    {
        $validated = $request->validate(
            ['reason' => ['required', 'string', 'min:10', 'max:500']],
            ['reason.required' => 'Tulis alasan penghapusan.', 'reason.min' => 'Alasan penghapusan minimal 10 karakter.'],
        );

        return new FineBillResource($this->bills->waive($bill, $request->user(), $validated['reason']));
    }
}
