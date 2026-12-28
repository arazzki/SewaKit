<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Rekening tujuan milik pengguna. Pemilik lama langsung memakai rekening penarikan terakhirnya.
 * Dulu isinya teks bebas, jadi yang tidak muat atau tidak sah dilewati; pemiliknya mengisi sendiri.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wallets', function (Blueprint $table) {
            $table->string('bank_name', 100)->nullable();
            $table->string('account_number', 30)->nullable();
            $table->string('account_name', 150)->nullable();
        });

        foreach (DB::table('withdrawals')->where('status', '!=', 'rejected')->orderBy('id')->get() as $withdrawal) {
            if (! $this->isUsable($withdrawal)) {
                continue;
            }

            DB::table('wallets')->where('id', $withdrawal->wallet_id)->update([
                'bank_name' => $withdrawal->bank_name,
                'account_number' => $withdrawal->account_number,
                'account_name' => $withdrawal->account_name,
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('wallets', function (Blueprint $table) {
            $table->dropColumn(['bank_name', 'account_number', 'account_name']);
        });
    }

    private function isUsable(object $withdrawal): bool
    {
        return preg_match('/^[0-9]{5,30}$/D', $withdrawal->account_number) === 1
            && mb_strlen($withdrawal->bank_name) <= 100
            && mb_strlen($withdrawal->account_name) <= 150;
    }
};
