<?php

namespace App\Http\Controllers;

use App\Http\Resources\WithdrawalResource;
use App\Models\Withdrawal;
use App\Services\WalletService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 4: penarikan dana yang diproses Admin. Rute-nya sudah dibatasi untuk admin. */
class WithdrawalReviewController extends Controller
{
    private const PER_PAGE = 20;

    public function __construct(private readonly WalletService $wallets) {}

    /** Yang belum diproses tampil lebih dulu, mulai dari yang paling lama menunggu. */
    public function index(): AnonymousResourceCollection
    {
        return WithdrawalResource::collection(Withdrawal::with('owner')
            ->orderByRaw('CASE WHEN status = ? THEN 0 ELSE 1 END', [Withdrawal::STATUS_PENDING])
            ->orderBy('created_at')
            ->orderBy('id')
            ->paginate(self::PER_PAGE));
    }

    public function approve(Request $request, Withdrawal $withdrawal): WithdrawalResource
    {
        return new WithdrawalResource($this->wallets->approve($withdrawal, $request->user())->load('owner'));
    }

    /** Body: { reason } */
    public function reject(Request $request, Withdrawal $withdrawal): WithdrawalResource
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ], [
            'reason.required' => 'Tulis alasan penolakan.',
            'reason.max' => 'Alasan penolakan maksimal 500 karakter.',
        ]);

        return new WithdrawalResource(
            $this->wallets->reject($withdrawal, $request->user(), $validated['reason'])->load('owner'),
        );
    }
}
