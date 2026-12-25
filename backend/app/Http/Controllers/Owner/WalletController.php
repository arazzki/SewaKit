<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Http\Resources\WithdrawalResource;
use App\Models\WalletCredit;
use App\Models\Withdrawal;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Fitur 4: saldo dan penarikan dana milik pengguna yang sedang masuk. */
class WalletController extends Controller
{
    public function __construct(private readonly WalletService $wallets) {}

    // GET /api/owner/wallet
    public function show(Request $request): JsonResponse
    {
        $wallet = $this->wallets->walletOf($request->user());

        return response()->json(['data' => [
            'balance' => $wallet->balance,
            'pendingWithdrawal' => (int) $wallet->withdrawals()->where('status', Withdrawal::STATUS_PENDING)->sum('amount'),
            'totalWithdrawn' => $wallet->total_withdrawn,
            'totalEarned' => $wallet->total_earned,
        ]]);
    }

    // GET /api/owner/wallet/credits
    public function credits(Request $request): JsonResponse
    {
        $credits = $this->wallets->walletOf($request->user())->credits()
            ->with('rental')
            ->latest()
            ->latest('id')
            ->get();

        return response()->json(['data' => $credits->map(fn (WalletCredit $credit) => [
            'id' => $credit->id,
            'rentalId' => $credit->rental_id,
            'itemName' => $credit->rental->item_name,
            'rentalStatus' => $credit->rental->status,
            'amount' => $credit->amount,
            'createdAt' => $credit->created_at->toIso8601String(),
        ])]);
    }

    // GET /api/owner/withdrawals
    public function withdrawals(Request $request): AnonymousResourceCollection
    {
        return WithdrawalResource::collection(
            Withdrawal::where('owner_id', $request->user()->id)->latest()->latest('id')->get()
        );
    }

    // POST /api/owner/withdrawals
    public function requestWithdrawal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:10000'],
            'bank_name' => ['required', 'string', 'max:100'],
            'account_number' => ['required', 'string', 'regex:/^[0-9]{5,30}$/'],
            'account_name' => ['required', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:500'],
        ], [
            'amount.required' => 'Isi nominal penarikan.',
            'amount.integer' => 'Nominal penarikan harus berupa angka bulat.',
            'amount.min' => 'Penarikan minimal Rp10.000.',
            'bank_name.required' => 'Pilih bank tujuan.',
            'account_number.required' => 'Isi nomor rekening.',
            'account_number.regex' => 'Nomor rekening harus 5 sampai 30 angka, tanpa spasi atau tanda baca.',
            'account_name.required' => 'Isi nama pemilik rekening.',
        ]);

        $withdrawal = $this->wallets->requestWithdrawal(
            $request->user(), [...$validated, 'amount' => (int) $validated['amount']],
        );

        return (new WithdrawalResource($withdrawal))
            ->additional(['message' => 'Pengajuan penarikan dana berhasil dibuat.'])
            ->response()
            ->setStatusCode(201);
    }
}
