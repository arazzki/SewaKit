<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['rentals', 'handovers'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                // Denda terbesar, dicatat saat sewa diajukan.
                $table->unsignedBigInteger('fine_limit')->default(0);
            });
            // Sewa lama tetap dibatasi depositnya.
            DB::table($name)->update(['fine_limit' => DB::raw('deposit_amount')]);
        }
    }

    public function down(): void
    {
        foreach (['rentals', 'handovers'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->dropColumn('fine_limit');
            });
        }
    }
};
