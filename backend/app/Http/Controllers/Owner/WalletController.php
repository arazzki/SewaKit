<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\Wallet;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WalletController extends Controller
{
    // GET /api/owner/wallet
    public function show(Request $request): JsonResponse
    {
        $wallet = Wallet::firstOrCreate(
            ['owner_id' => $request->user()->id],
            [
                'balance'         => 0,
                'total_earned'    => 0,
                'total_withdrawn' => 0,
            ]
        );

        return response()->json([
            'data' => $wallet,
        ]);
    }

    // GET /api/owner/withdrawals
    public function withdrawals(Request $request): JsonResponse
    {
        $withdrawals = Withdrawal::where('owner_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json([
            'data' => $withdrawals,
        ]);
    }

    // POST /api/owner/withdrawals
    public function requestWithdrawal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount'         => ['required', 'integer', 'min:10000'],
            'bank_name'      => ['required', 'string', 'max:100'],
            'account_number' => ['required', 'string', 'max:50'],
            'account_name'   => ['required', 'string', 'max:150'],
            'notes'          => ['nullable', 'string', 'max:500'],
        ]);

        $userId = $request->user()->id;

        return DB::transaction(function () use ($userId, $validated) {
            $wallet = Wallet::where('owner_id', $userId)->lockForUpdate()->first();

            if (! $wallet || $wallet->balance < $validated['amount']) {
                return response()->json([
                    'message' => 'Saldo tidak mencukupi untuk penarikan dana.',
                ], 422);
            }

            $wallet->decrement('balance', $validated['amount']);
            $wallet->increment('total_withdrawn', $validated['amount']);

            $withdrawal = Withdrawal::create([
                'wallet_id'      => $wallet->id,
                'owner_id'       => $userId,
                'amount'         => $validated['amount'],
                'bank_name'      => $validated['bank_name'],
                'account_number' => $validated['account_number'],
                'account_name'   => $validated['account_name'],
                'status'         => 'pending',
                'notes'          => $validated['notes'] ?? null,
            ]);

            return response()->json([
                'message' => 'Pengajuan penarikan dana berhasil dibuat.',
                'data'    => $withdrawal,
            ], 201);
        });
    }
}