<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Sewa yang selesai sebelum fitur saldo ada juga harus masuk saldo pemiliknya. */
return new class extends Migration
{
    public function up(): void
    {
        $rentals = DB::table('rentals')
            ->where('owner_compensation', '>', 0)
            ->whereNotIn('id', DB::table('wallet_credits')->select('rental_id'))
            ->orderBy('id')
            ->get(['id', 'owner_id', 'owner_compensation', 'updated_at']);

        foreach ($rentals as $rental) {
            DB::table('wallets')->insertOrIgnore([
                'owner_id' => $rental->owner_id, 'created_at' => now(), 'updated_at' => now(),
            ]);
            $wallet = DB::table('wallets')->where('owner_id', $rental->owner_id);
            DB::table('wallet_credits')->insert([
                'wallet_id' => (clone $wallet)->value('id'),
                'rental_id' => $rental->id,
                'amount' => $rental->owner_compensation,
                'created_at' => $rental->updated_at,
                'updated_at' => $rental->updated_at,
            ]);
            $wallet->incrementEach(['balance' => $rental->owner_compensation, 'total_earned' => $rental->owner_compensation]);
        }
    }

    public function down(): void
    {
        // Datanya ikut hilang saat tabel wallet_credits dihapus.
    }
};
